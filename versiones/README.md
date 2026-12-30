# Aplicación

| Archivo | Para qué |
|---|---|
| [AbrirAlmacen.html](AbrirAlmacen.html) | **El que se usa.** Baja la aplicación, la abre y la mantiene al día. |
| [AbrirPruebas.html](AbrirPruebas.html) | Lo mismo con lo que está en prueba y con sus propios datos. |
| [motor.almacen](motor.almacen) | La aplicación para instalarla sin internet: *Usar un archivo…* |
| [ControlAlmacen.html](ControlAlmacen.html) | La aplicación suelta, sin actualizaciones. |

Se descargan con **Download raw file** en GitHub y se abren en Edge. `version.json` y `cerradura.json` los lee la
aplicación ([cómo funciona](../docs/18-llave-y-actualizaciones.md)).

Con `ControlAlmacen.html` suelto, al actualizar conserva el nombre y la ubicación del archivo, usa el mismo navegador y borra las copias anteriores:
todas comparten los mismos datos y una versión vieja no conoce los cambios de la nueva.
Los datos y los respaldos permanecen en el equipo.

Incluye inventario, vales, conteos físicos, etiquetas, archivos Excel y conciliación con Dynamics AX.

[Guía de uso](../docs/10-instalacion-y-uso.md)

Para verificar la integridad del archivo:

```bash
cd versiones
sha256sum -c SHA256.txt
```
