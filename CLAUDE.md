# CLAUDE.md

## Commands

Always run tests and artisan commands through Laravel Sail, never with the
host's PHP (it lacks the SQLite driver the test suite needs) and never through
ad-hoc `docker run` containers.

```bash
./vendor/bin/sail up -d                  # start the containers first if they are stopped
./vendor/bin/sail artisan <command>
./vendor/bin/sail artisan test           # PHPUnit (Unit + Feature)
./vendor/bin/sail npm run test:qso-map   # radio map tests
./vendor/bin/sail npm run build          # required before test:frontend
./vendor/bin/sail npm run test:frontend  # icon, island, and built manifest checks
```
