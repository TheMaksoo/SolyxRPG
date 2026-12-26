# Use stage.py's filtered archive and reviewed digest pins only.
ARG PHP
ARG COMPOSER
ARG NODE
FROM ${COMPOSER} AS composer
FROM ${PHP} AS base
RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
 && docker-php-ext-install pdo_mysql pcntl && a2enmod rewrite \
 && sed -i 's|/var/www/html|/var/www/html/public|g' /etc/apache2/sites-available/000-default.conf \
 && printf '%s\n' '<Directory /var/www/html/public>' 'Options -Indexes' 'AllowOverride All' 'SetEnv HTTPS on' '</Directory>' > /etc/apache2/conf-enabled/game.conf
WORKDIR /var/www/html

FROM base AS dependencies
COPY --from=composer /usr/bin/composer /usr/bin/composer
RUN apt-get update && apt-get install -y --no-install-recommends unzip
COPY . .
RUN test ! -f public/hot && test ! -d public/build && test ! -f bootstrap/cache/config.php
RUN mkdir -p bootstrap/cache storage/framework/views storage/logs \
 && composer install --prefer-dist --no-interaction --no-dev --no-plugins --no-scripts --optimize-autoloader \
 && composer check-platform-reqs --no-dev

FROM ${NODE} AS assets
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY --from=dependencies /var/www/html/ ./
ARG VITE_PUSHER_APP_KEY
ARG VITE_PUSHER_APP_CLUSTER
ARG VITE_TURNSTILE_SITE_KEY
RUN npm run build && test -s public/build/manifest.json

FROM base
COPY --from=dependencies /var/www/html/ ./
COPY --from=assets /game/public/build/ public/build/
RUN mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
 && chown -R www-data:www-data storage bootstrap/cache
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
 CMD ["php","-r","$r=@file_get_contents('http://127.0.0.1/up',false,stream_context_create(['http'=>['follow_location'=>0,'timeout'=>3]]));exit($r && str_contains($http_response_header[0],' 200 ')?0:1);"]
CMD ["apache2-foreground"]
