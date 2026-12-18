
import asyncio

from channels.generic.websocket import AsyncJsonWebsocketConsumer
from channels.db import database_sync_to_async

from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework_simplejwt.exceptions import TokenError

from core.models import PerfilUsuario


class RestauranteConsumer(AsyncJsonWebsocketConsumer):

    nombre_grupo = 'restaurante.eventos'

    async def connect(self):

        self.token = None
        self.autenticado = False
        self.en_grupo = False

        await self.accept()

        self.tarea_autenticacion = asyncio.create_task(
            self.limite_autenticacion()
        )

    async def limite_autenticacion(self):

        await asyncio.sleep(10)

        if not self.autenticado:
            await self.close(code=4401)

    @database_sync_to_async
    def validar_usuario(self, token):

        try:

            token_validado = AccessToken(token)

            usuario = JWTAuthentication().get_user(
                token_validado
            )

            return usuario.is_active and (
                PerfilUsuario.objects.filter(
                    usuario_id=usuario.id,
                    activo=True,
                    rol__in=[
                        'ADMIN',
                        'MOZO',
                        'COCINERO',
                        'CAJERO'
                    ]
                ).exists()
            )

        except (TokenError, AuthenticationFailed):

            return False

    async def receive_json(self, content, **kwargs):

        if self.autenticado:
            return

        if not isinstance(content, dict):
            await self.close(code=4400)
            return

        if content.get('tipo') != 'autenticar':
            await self.close(code=4401)
            return

        token = content.get('token')

        if (
            not isinstance(token, str)
            or not token
            or len(token) > 8192
        ):
            await self.close(code=4401)
            return

        if not await self.validar_usuario(token):
            await self.close(code=4401)
            return

        self.token = token
        self.autenticado = True

        self.tarea_autenticacion.cancel()

        await self.channel_layer.group_add(
            self.nombre_grupo,
            self.channel_name
        )

        self.en_grupo = True

        await self.send_json({
            'tipo': 'conexion',
            'estado': 'conectado',
            'mensaje': 'WebSocket autenticado correctamente.'
        })

    async def restaurante_cambio(self, event):

        if not self.autenticado:
            return

        if not await self.validar_usuario(self.token):
            await self.close(code=4401)
            return

        await self.send_json({
            'tipo': 'cambio',
            'modulo': event.get('modulo', 'general')
        })

    async def disconnect(self, close_code):

        tarea = getattr(
            self,
            'tarea_autenticacion',
            None
        )

        if tarea:
            tarea.cancel()

        if getattr(self, 'en_grupo', False):

            await self.channel_layer.group_discard(
                self.nombre_grupo,
                self.channel_name
            )
