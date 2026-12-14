# Site estático de Miguel Dendasck — imagem de produção (nginx)
FROM nginx:1.27-alpine

# Config do servidor
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Conteúdo do site
COPY . /usr/share/nginx/html

# Remove arquivos de build/deploy do web root (o conteúdo publicado fica limpo)
RUN rm -f /usr/share/nginx/html/Dockerfile \
          /usr/share/nginx/html/nginx.conf \
          /usr/share/nginx/html/.dockerignore \
          /usr/share/nginx/html/README.md \
 && rm -rf /usr/share/nginx/html/.claude \
           /usr/share/nginx/html/.git

EXPOSE 80

# Healthcheck simples
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
