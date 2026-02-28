TDDD97 - labs
===
- Gunicorn server command
  
```bash
gunicorn -b 127.0.0.1:5000 --workers 1 --threads 5 \
  --no-control-socket \
  --log-level info \
  --access-logfile - \
  --error-logfile - \
  --capture-output \
  server:app
```