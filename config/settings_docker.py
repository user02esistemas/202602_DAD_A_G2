
from .settings_servicio import *

import os

from django.core.exceptions import ImproperlyConfigured



# CONFIGURACION DOCKER

DEBUG = True

ALLOWED_HOSTS = [
    'localhost',
    '127.0.0.1',
    'salon',
    'cocina',
    'caja'
]



# SQL SERVER

DATABASES['default']['HOST'] = 'host.docker.internal'

DATABASES['default']['PORT'] = os.environ.get(
    'RESTAURANTE_SQL_PORT',
    '14330'
)

DATABASES['default']['USER'] = os.environ.get(
    'DOCKER_SQL_USER',
    DATABASES['default'].get('USER', '')
)

DATABASES['default']['PASSWORD'] = os.environ.get(
    'DOCKER_SQL_PASSWORD',
    DATABASES['default'].get('PASSWORD', '')
)

if not DATABASES['default']['USER']:

    raise ImproperlyConfigured(
        'Se requiere un usuario SQL Server.'
    )

DATABASES['default']['OPTIONS'] = {

    'driver': 'ODBC Driver 18 for SQL Server',

    'host_is_server': True,

    'connection_timeout': 5,

    'extra_params': (
        'Encrypt=yes;'
        'TrustServerCertificate=yes;'
    )

}



# REDIS


CHANNEL_LAYERS = {

    'default': {

        'BACKEND': (
            'channels_redis.core.RedisChannelLayer'
        ),

        'CONFIG': {

            'hosts': [
                ('redis', 6379)
            ]

        }

    }

}



# ARCHIVOS ESTATICOS Y MULTIMEDIA


MEDIA_URL = '/media/'

MEDIA_ROOT = BASE_DIR / 'media'

STATIC_URL = '/static/'
