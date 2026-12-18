from .settings import *

import os

from django.core.exceptions import ImproperlyConfigured



# CONFIGURACION DEL SERVICIO


RESTAURANTE_SERVICIO = os.environ.get(
    'RESTAURANTE_SERVICIO',
    ''
).strip().lower()


SERVICIOS_VALIDOS = [
    'salon',
    'cocina',
    'caja'
]


if RESTAURANTE_SERVICIO not in SERVICIOS_VALIDOS:

    raise ImproperlyConfigured(
        'Debe indicar RESTAURANTE_SERVICIO: '
        'salon, cocina o caja.'
    )



# ENRUTAMIENTO INDEPENDIENTE


ROOT_URLCONF = 'config.urls_servicio'

ASGI_APPLICATION = 'config.asgi_servicio.application'