FROM php:8.2-apache

RUN docker-php-ext-install mysqli

RUN a2enmod rewrite headers

COPY API/ /var/www/html/
COPY certs/isrgrootx1.pem /etc/ssl/certs/tidb-ca.pem
COPY config.json /var/www/html/config.json

RUN mkdir -p /var/www/html/imagenes \
    && chown -R www-data:www-data /var/www/html/imagenes \
    && chmod -R 775 /var/www/html/imagenes

RUN chown -R www-data:www-data /var/www/html

EXPOSE 80

CMD ["apache2-foreground"]
