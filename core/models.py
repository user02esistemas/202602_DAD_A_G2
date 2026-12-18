
from django.db import models
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.utils import timezone



# ADMINISTRADOR PERSONALIZADO DE USUARIOS


class AuthUserManager(BaseUserManager):
    use_in_migrations = True

    def get_by_natural_key(self, username):
        return self.get(username=username)

    def create_user(self, username, password=None, **extra_fields):
        if not username:
            raise ValueError('El nombre de usuario es obligatorio.')

        username = self.model.normalize_username(username)

        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('is_staff', False)
        extra_fields.setdefault('is_superuser', False)

        user = self.model(username=username, **extra_fields)

        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()

        user.save(using=self._db)
        return user

    def create_superuser(self, username, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)

        if extra_fields.get('is_staff') is not True:
            raise ValueError('El superusuario debe tener is_staff=True.')

        if extra_fields.get('is_superuser') is not True:
            raise ValueError('El superusuario debe tener is_superuser=True.')

        return self.create_user(username, password, **extra_fields)



# 1. USUARIOS
# Tabla SQL: auth_user


class AuthUser(AbstractBaseUser):

    id = models.AutoField(primary_key=True)

    is_superuser = models.BooleanField(default=False)

    username = models.CharField(
        max_length=150,
        unique=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    first_name = models.CharField(
        max_length=150,
        default='',
        db_collation='Modern_Spanish_CI_AS'
    )

    last_name = models.CharField(
        max_length=150,
        default='',
        db_collation='Modern_Spanish_CI_AS'
    )

    email = models.CharField(
        max_length=254,
        default='',
        db_collation='Modern_Spanish_CI_AS'
    )

    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    date_joined = models.DateTimeField(default=timezone.now)

    objects = AuthUserManager()

    USERNAME_FIELD = 'username'
    REQUIRED_FIELDS = []
    EMAIL_FIELD = 'email'

    def has_perm(self, perm, obj=None):
        if not self.is_active:
            return False

        if self.is_superuser:
            return True

        perfil = getattr(self, 'perfil', None)
        return perfil is not None and perfil.rol == 'ADMIN'

    def has_module_perms(self, app_label):
        return self.has_perm(None)

    def get_full_name(self):
        return f'{self.first_name} {self.last_name}'.strip()

    def get_short_name(self):
        return self.first_name

    def __str__(self):
        return self.username

    class Meta:
        managed = False
        db_table = 'auth_user'



# 2. PERFIL DE USUARIO
# Tabla SQL: perfil_usuario


class PerfilUsuario(models.Model):

    ROL_CHOICES = [
        ('MOZO', 'Mozo'),
        ('COCINERO', 'Cocinero'),
        ('CAJERO', 'Cajero'),
        ('ADMIN', 'Administrador'),
    ]

    id = models.AutoField(primary_key=True)

    usuario = models.OneToOneField(
        AuthUser,
        on_delete=models.DO_NOTHING,
        db_column='usuario_id',
        related_name='perfil'
    )

    dni = models.CharField(
        max_length=8,
        unique=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    rol = models.CharField(
        max_length=20,
        choices=ROL_CHOICES,
        db_collation='Modern_Spanish_CI_AS'
    )

    activo = models.BooleanField(default=True)

    def __str__(self):
        return f'{self.usuario.username} - {self.rol}'

    class Meta:
        managed = False
        db_table = 'perfil_usuario'



# 3. ZONAS
# Tabla SQL: zona


class Zona(models.Model):

    id = models.AutoField(primary_key=True)

    nombre = models.CharField(
        max_length=50,
        unique=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    descripcion = models.TextField(
        blank=True,
        null=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    def __str__(self):
        return self.nombre

    class Meta:
        managed = False
        db_table = 'zona'



# 4. MESAS
# Tabla SQL: mesa


class Mesa(models.Model):

    ESTADO_CHOICES = [
        ('LIBRE', 'Libre'),
        ('OCUPADA', 'Ocupada'),
        ('RESERVADA', 'Reservada'),
        ('LIMPIEZA', 'Limpieza'),
    ]

    id = models.AutoField(primary_key=True)

    numero = models.IntegerField(unique=True)
    capacidad = models.IntegerField()

    zona = models.ForeignKey(
        Zona,
        on_delete=models.DO_NOTHING,
        db_column='zona_id',
        related_name='mesas'
    )

    estado = models.CharField(
        max_length=20,
        choices=ESTADO_CHOICES,
        default='LIBRE',
        db_collation='Modern_Spanish_CI_AS'
    )

    def __str__(self):
        return f'Mesa {self.numero}'

    class Meta:
        managed = False
        db_table = 'mesa'



# 5. CATEGORÍAS
# Tabla SQL: categoria


class Categoria(models.Model):

    id = models.AutoField(primary_key=True)

    nombre = models.CharField(
        max_length=100,
        db_collation='Modern_Spanish_CI_AS'
    )

    es_bebida = models.BooleanField(default=False)
    orden_display = models.IntegerField(default=0)
    activo = models.BooleanField(default=True)

    def __str__(self):
        return self.nombre

    class Meta:
        managed = False
        db_table = 'categoria'



# 6. PLATOS
# Tabla SQL: plato


class Plato(models.Model):

    id = models.AutoField(primary_key=True)

    nombre = models.CharField(
        max_length=100,
        db_collation='Modern_Spanish_CI_AS'
    )

    descripcion = models.TextField(
        blank=True,
        null=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    precio = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    categoria = models.ForeignKey(
        Categoria,
        on_delete=models.DO_NOTHING,
        db_column='categoria_id',
        related_name='platos'
    )

    tiempo_preparacion_min = models.IntegerField()
    disponible = models.BooleanField(default=True)
    imagen = models.ImageField(upload_to='platos/', max_length=255, blank=True, null=True)
    imagen_url = models.URLField(max_length=2048, blank=True, null=True)

    def __str__(self):
        return self.nombre

    class Meta:
        managed = False
        db_table = 'plato'



# 7. UNIDADES
# Tabla SQL: unidad


class Unidad(models.Model):

    id = models.AutoField(primary_key=True)

    nombre = models.CharField(
        max_length=50,
        db_collation='Modern_Spanish_CI_AS'
    )

    abreviatura = models.CharField(
        max_length=10,
        db_collation='Modern_Spanish_CI_AS'
    )

    es_base = models.BooleanField(default=False)

    def __str__(self):
        return f'{self.nombre} ({self.abreviatura})'

    class Meta:
        managed = False
        db_table = 'unidad'



# 8. INSUMOS
# Tabla SQL: insumo


class Insumo(models.Model):

    id = models.AutoField(primary_key=True)

    nombre = models.CharField(
        max_length=100,
        db_collation='Modern_Spanish_CI_AS'
    )

    unidad = models.ForeignKey(
        Unidad,
        on_delete=models.DO_NOTHING,
        db_column='unidad_id',
        related_name='insumos'
    )

    stock_actual = models.DecimalField(
    max_digits=11,
    decimal_places=3,
    default=0
    )

    stock_minimo = models.DecimalField(
        max_digits=11,
        decimal_places=3,
        default=0
    )

    costo_unitario = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    def __str__(self):
        return self.nombre

    class Meta:
        managed = False
        db_table = 'insumo'



# 9. RECETAS E INSUMOS
# Tabla SQL: receta_insumo


class RecetaInsumo(models.Model):

    id = models.AutoField(primary_key=True)

    plato = models.ForeignKey(
        Plato,
        on_delete=models.DO_NOTHING,
        db_column='plato_id',
        related_name='receta_insumos'
    )

    insumo = models.ForeignKey(
        Insumo,
        on_delete=models.DO_NOTHING,
        db_column='insumo_id',
        related_name='recetas'
    )

    cantidad_por_porcion = models.DecimalField(
        max_digits=10,
        decimal_places=3
    )

    def __str__(self):
        return f'{self.plato.nombre} - {self.insumo.nombre}'

    class Meta:
        managed = False
        db_table = 'receta_insumo'
        unique_together = (('plato', 'insumo'),)



# 10. COMANDAS
# Tabla SQL: comanda


class Comanda(models.Model):

    ESTADO_CHOICES = [
        ('ABIERTA', 'Abierta'),
        ('EN_PREPARACION', 'En preparación'),
        ('LISTA', 'Lista'),
        ('COBRADA', 'Cobrada'),
        ('ANULADA', 'Anulada'),
    ]

    id = models.AutoField(primary_key=True)

    mesa = models.ForeignKey(
        Mesa,
        on_delete=models.DO_NOTHING,
        db_column='mesa_id',
        related_name='comandas'
    )

    mozo = models.ForeignKey(
        PerfilUsuario,
        on_delete=models.DO_NOTHING,
        db_column='mozo_id',
        related_name='comandas'
    )

    estado = models.CharField(
        max_length=20,
        choices=ESTADO_CHOICES,
        default='ABIERTA',
        db_collation='Modern_Spanish_CI_AS'
    )

    fecha_apertura = models.DateTimeField()

    total = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    def __str__(self):
        return f'Comanda {self.id} - Mesa {self.mesa.numero}'

    class Meta:
        managed = False
        db_table = 'comanda'



# 11. LÍNEAS DE COMANDA
# Tabla SQL: linea_comanda


class LineaComanda(models.Model):

    ESTADO_CHOICES = [
        ('PENDIENTE', 'Pendiente'),
        ('EN_PREP', 'En preparación'),
        ('LISTO', 'Listo'),
        ('ENTREGADO', 'Entregado'),
    ]

    id = models.AutoField(primary_key=True)

    comanda = models.ForeignKey(
        Comanda,
        on_delete=models.DO_NOTHING,
        db_column='comanda_id',
        related_name='lineas'
    )

    plato = models.ForeignKey(
        Plato,
        on_delete=models.DO_NOTHING,
        db_column='plato_id',
        related_name='lineas_comanda'
    )

    cantidad = models.IntegerField()

    subtotal = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    observacion = models.TextField(
        blank=True,
        null=True,
        db_collation='Modern_Spanish_CI_AS'
    )

    estado = models.CharField(
        max_length=20,
        choices=ESTADO_CHOICES,
        default='PENDIENTE',
        db_collation='Modern_Spanish_CI_AS'
    )

    def __str__(self):
        return f'{self.plato.nombre} - {self.cantidad}'

    class Meta:
        managed = False
        db_table = 'linea_comanda'
    
    fecha_inicio_preparacion = models.DateTimeField(
        null=True,
        blank=True
    )

    fecha_fin_preparacion = models.DateTimeField(
        null=True,
        blank=True
    )


# 12. CAJA
# Tabla SQL: caja


class Caja(models.Model):

    id = models.AutoField(primary_key=True)

    turno = models.CharField(
        max_length=20,
        db_collation='Modern_Spanish_CI_AS'
    )

    cajero = models.ForeignKey(
        PerfilUsuario,
        on_delete=models.DO_NOTHING,
        db_column='cajero_id',
        related_name='cajas'
    )

    saldo_inicial = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    saldo_final = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True
    )

    estado = models.CharField(
        max_length=20,
        db_collation='Modern_Spanish_CI_AS'
    )

    fecha_apertura = models.DateTimeField()
    fecha_cierre = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f'Caja {self.turno} - {self.estado}'

    class Meta:
        managed = False
        db_table = 'caja'



# 13. PAGOS
# Tabla SQL: pago



class Pago(models.Model):
    comanda = models.ForeignKey(Comanda, models.DO_NOTHING)

    caja = models.ForeignKey(
        'Caja',
        models.DO_NOTHING,
        db_column='caja_id',
        blank=True,
        null=True
    )

    metodo = models.CharField(
        max_length=30,
        db_collation='Modern_Spanish_CI_AS'
    )

    monto = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    vuelto = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    referencia = models.CharField(
        max_length=100,
        db_collation='Modern_Spanish_CI_AS',
        blank=True,
        null=True
    )

    fecha_pago = models.DateTimeField(auto_now_add=True)

    class Meta:
        managed = False
        db_table = 'pago'


