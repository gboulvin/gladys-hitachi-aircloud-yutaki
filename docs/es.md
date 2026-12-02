# Hitachi airCloud / Yutaki

Controle sus aires acondicionados y bombas de calor Hitachi desde Gladys, mediante la nube airCloud (cuenta de la app Hitachi airCloud Home).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Hitachi airCloud / Yutaki** y pulse **Instalar**.
3. Espere a que arranque el contenedor.

## Configuración

Introduzca el **correo** (o móvil) y la **contraseña** de su cuenta airCloud Home y guarde. El botón **Probar la conexión** indica cuántas unidades se encontraron. El intervalo de actualización es de 5 minutos por defecto (mínimo 60 s). El acceso es solo por la nube: requiere conexión a internet.

## Uso

Abra la pestaña **Descubrimiento** y añada sus unidades. Cada unidad ofrece encendido, modo (auto, frío, calor, seco, ventilación), temperatura objetivo (16 a 30 °C), velocidad del ventilador y temperatura de la sala. Los cambios hechos con el mando o la app se recogen en la siguiente actualización.

## Escenas y paneles

- **Disparadores**: _Unidad encendida o apagada_ y _Modo de la unidad cambiado_ (filtro por unidad, estado o modo).
- **Acciones**: _Encender o apagar una unidad_, _Fijar la temperatura objetivo_, _Actualizar las unidades_.
- **Widget** _Resumen de unidades_: temperatura, modo y consigna de cada unidad y un botón de actualizar.

> La API de airCloud no es pública y puede cambiar: si la conexión deja de funcionar tras una actualización de airCloud, busque una nueva versión de la integración.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-hitachi-aircloud-yutaki/issues).
