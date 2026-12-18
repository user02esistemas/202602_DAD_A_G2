import asyncio
import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction


logger = logging.getLogger(__name__)



# PUBLICAR EVENTOS MEDIANTE REDIS


async def enviar_evento(modulo):

    canal = get_channel_layer()

    await asyncio.wait_for(

        canal.group_send(

            'restaurante.eventos',

            {
                'type': 'restaurante.cambio',
                'modulo': modulo
            }

        ),

        timeout=2

    )


def notificar_cambio(modulo):

    def publicar():

        try:

            async_to_sync(enviar_evento)(modulo)

            logger.info(
                'Evento publicado: %s',
                modulo
            )

        except Exception:

            logger.exception(
                'No se pudo publicar el evento: %s',
                modulo
            )

    transaction.on_commit(
        publicar,
        robust=True
    )

    