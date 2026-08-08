# Serves the app as a container -- used by Railway / Render / Fly / any Docker host.
# GitHub Pages does NOT use this file; there the folder is served directly.
FROM caddy:2-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY . /srv

# Railway sets $PORT; 8080 is the local default
EXPOSE 8080

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
