FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FLAG=COOKIES{sw33t_cru5h_m4st3r}

WORKDIR /srv/sugarcrumbs

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py engine.py levels.py vault_secrets.py ./
COPY static ./static

# Render provides $PORT; fall back to 8000 for local docker runs.
CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 4 --timeout 60 --access-logfile - app:app"]
