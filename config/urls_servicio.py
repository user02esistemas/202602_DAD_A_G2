
from django.conf import settings
from django.http import JsonResponse
from django.urls import path, include

from core.servicios import agrupar_rutas



# IDENTIFICAR SERVICIO ACTUAL


servicio_actual = settings.RESTAURANTE_SERVICIO

grupos = agrupar_rutas()



# ENDPOINT DE ESTADO DEL SERVICIO


def salud_servicio(request):

    respuesta = JsonResponse({

        'estado': 'OK',

        'servicio': servicio_actual,

        'aplicacion': 'SistemaRestaurante'

    })

    respuesta['Cache-Control'] = 'no-store'

    return respuesta


# RUTAS EXCLUSIVAS DE CADA SERVICIO


urlpatterns = [

    path(
        'salud/',
        salud_servicio,
        name='salud-servicio'
    ),

    path(
        'api/',
        include(grupos[servicio_actual])
    )

]



# FRONTEND Y AUTENTICACION
# SOLO EN EL SERVICIO SALON


if servicio_actual == 'salon':

    from config.urls import urlpatterns as rutas_originales

    for patron in rutas_originales:

        ruta = str(patron.pattern)

        # NO VOLVER A INCLUIR TODAS LAS API

        if ruta == 'api/':
            continue

        urlpatterns.append(patron)
