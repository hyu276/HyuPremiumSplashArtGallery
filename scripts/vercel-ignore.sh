#!/bin/sh
# Vercel exit 0 skips the build; exit 1 continues it.
if [ "${VERCEL_GIT_COMMIT_REF:-}" != main ]; then
  exit 0
fi

changes="$(git diff --name-only HEAD^ HEAD)" || exit 1

# The browser dashboard lives on GitHub Pages, not on Vercel.
if [ "$changes" = 'assets/js/admin-github.bundle.js' ]; then
  exit 0
fi

# Standalone GitHub Pages tracker & admin live on GitHub Pages, not on Vercel.
TASK_TRACK_PAGES_REGEX='^(tracktaskgrvip[.]html|admintasktrack[.]html|assets/js/task-tracker-core[.]js|assets/js/admin-tasktrack[.]js|assets/css/admin-tasktrack[.]css)$'
TASK_TRACK_ALLOW_REGEX='^(tracktaskgrvip[.]html|admintasktrack[.]html|assets/js/task-tracker-core[.]js|assets/js/admin-tasktrack[.]js|assets/css/admin-tasktrack[.]css|AGENTS[.]md|Repository Rules/README[.]md|Repository Rules/10-TRACKTASKGRVIP-GITHUB-PAGES[.]md)$'
if printf '%s\n' "$changes" | grep -Eq "$TASK_TRACK_PAGES_REGEX" && ! printf '%s\n' "$changes" | grep -Eqv "$TASK_TRACK_ALLOW_REGEX"; then
  exit 0
fi

# Preserve the existing GitHub Pages-only Khung Skin skip rule.
printf '%s\n' "$changes" | grep -qx 'khungskin.html' || exit 1
if printf '%s\n' "$changes" | grep -Eqv '^(khungskin[.]html|AGENTS[.]md|vercel[.]json)$'; then
  exit 1
fi
exit 0
