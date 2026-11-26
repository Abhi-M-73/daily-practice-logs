const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const LOG_FILE = path.join(__dirname, "activity-log.txt");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (q) => new Promise((res) => rl.question(q, (ans) => res(ans.trim())));

function pad(n) {
  return String(n).padStart(2, "0");
}

function formatGitDate(date) {
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const absMin = Math.abs(offsetMin);
  const offH = pad(Math.floor(absMin / 60));
  const offM = pad(absMin % 60);

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${sign}${offH}:${offM}`;
}

function parseDateOnly(str) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return d;
}

async function run() {
  try {
    execSync("git rev-parse --is-inside-work-tree", { stdio: "ignore" });
  } catch {
    console.error("Error: Ye folder Git repository nahi hai. Pehle 'git init' chalao.");
    rl.close();
    process.exit(1);
  }

  const startInput = await ask("Start Date (YYYY-MM-DD): ");
  const endInput = await ask("End Date (YYYY-MM-DD): ");
  const commitsInput = await ask("Max commits per day (default 3): ");
  const skipChanceInput = await ask("Kuch din randomly skip karne hain? (y/n, default y): ");

  rl.close();

  const startDate = parseDateOnly(startInput);
  const endDate = parseDateOnly(endInput);
  const maxCommits = Math.max(1, Number.parseInt(commitsInput, 10) || 3);
  const allowSkip = skipChanceInput.toLowerCase() !== "n";

  if (!startDate || !endDate || startDate > endDate) {
    console.error("Invalid dates! Sahi format (YYYY-MM-DD) daalo aur Start Date <= End Date rakho.");
    process.exit(1);
  }

  let totalCommits = 0;

  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    // Natural look ke liye ~20% din skip (agar 'n' dala toh har ek din fill hoga)
    if (allowSkip && Math.random() < 0.2) continue;

    const countToday = Math.floor(Math.random() * maxCommits) + 1;

    for (let c = 0; c < countToday; c++) {
      const commitDate = new Date(d);
      commitDate.setHours(10 + Math.floor(Math.random() * 12)); // 10 AM - 9:59 PM
      commitDate.setMinutes(Math.floor(Math.random() * 60));
      commitDate.setSeconds(Math.floor(Math.random() * 60));

      const dateStr = formatGitDate(commitDate);
      const dayLabel = dateStr.slice(0, 10);
      totalCommits++;

      fs.appendFileSync(
        LOG_FILE,
        `[${dateStr}] Activity log #${totalCommits} (${dayLabel})\n`,
        "utf8"
      );

      execSync("git add .");
      execSync(`git commit -m "chore: update log for ${dayLabel}"`, {
        env: {
          ...process.env,
          GIT_AUTHOR_DATE: dateStr,
          GIT_COMMITTER_DATE: dateStr,
        },
      });
    }
  }

  console.log(`\nDone! ${startInput} se ${endInput} tak total ${totalCommits} commits ban gaye.`);
  console.log("Ab 'git push -u origin main' chala do.");
}

run();