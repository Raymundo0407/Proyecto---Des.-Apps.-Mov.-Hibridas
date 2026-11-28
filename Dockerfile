
FROM php:8.2-apache

RUN docker-php-ext-install mysqli
RUN a2enmod rewrite headers

COPY API/ /var/www/html/
COPY config.json /var/www/html/config.json

RUN chown -R www-data:www-data /var/www/html

EXPOSE 80

CMD ["apache2-foreground"]

