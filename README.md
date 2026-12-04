# A-LosPits

A-LosPits es una aplicación web progresiva (PWA) para controlar vehículos, mantenimientos, reparaciones, repuestos, combustible e historial de gastos. Funciona como una SPA estática y guarda los datos localmente en IndexedDB.

## Funcionalidades

- Registro, edición, archivo y eliminación de vehículos.
- Registro de mantenimientos y reparaciones.
- Asociación de repuestos a servicios y actualización automática del costo.
- Registro de cargas de combustible y cálculo de rendimiento.
- Resumen con filtros por vehículo y período.
- Gráficos locales con Chart.js.
- Historial consolidado y indicadores acumulados por vehículo.
- Exportación e importación de respaldos JSON.
- Datos de ejemplo para evaluar la aplicación.
- Tema claro/oscuro y preferencias regionales.
- Modo PWA con instalación, caché offline y aviso de actualizaciones.

## Ejecución local

La aplicación no requiere compilación ni dependencias de ejecución. Se puede servir desde cualquier servidor estático:

```powershell
python -m http.server 8000
```

Si `python` no está disponible, también se puede usar Node.js:

```powershell
npx http-server . -p 8000
```

Después, abrir `http://localhost:8000`.

Se recomienda usar HTTP en `localhost` o un despliegue HTTPS. IndexedDB y el Service Worker tienen acceso completo en esos contextos.

## Despliegue estático

La carpeta raíz puede publicarse directamente en un hosting estático. No se requiere un servidor de aplicaciones ni API.

Configuración mínima:

- Publicar el contenido completo de la raíz del repositorio.
- Mantener las rutas relativas existentes.
- Servir `index.html` como página inicial.
- Usar HTTPS para habilitar instalación PWA y Service Worker.

El repositorio incluye un flujo de GitHub Actions para GitHub Pages. Al publicar `main`, el flujo carga los archivos de la raíz como sitio estático.

1. Abrir **Settings > Pages** del repositorio.
2. Seleccionar **GitHub Actions** como fuente.
3. Ejecutar el flujo o subir cambios a `main`.
4. Agregar la URL publicada aquí después del primer despliegue.

Cloudflare Pages, Netlify o Vercel también son opciones compatibles.

## Tecnología

- JavaScript ES Modules.
- IndexedDB para persistencia local.
- LocalStorage con prefijo `vm.` para preferencias.
- Chart.js 4.6.2 incluido localmente en `lib/chart.umd.min.js`.
- Service Worker y Web App Manifest para PWA.

## Persistencia de datos

IndexedDB utiliza la base `ALosPitsDB` y los siguientes almacenes:

| Store | Descripción | Índices principales |
| --- | --- | --- |
| `vehicles` | Vehículos registrados | `alias`, `type`, `fuelType`, `active` |
| `services` | Servicios y reparaciones | `vehicleId`, `date`, `type`, `category`, `status`, `partIds` |
| `parts` | Repuestos asociados o pendientes | `vehicleId`, `date`, `category` |
| `fuelLogs` | Cargas de combustible | `vehicleId`, `date`, `fullTank` |

Los respaldos JSON validan formato, versión, relaciones entre vehículos, servicios y repuestos antes de reemplazar los datos.

## Estructura

```text
A-LosPits/
├── index.html
├── manifest.webmanifest
├── sw.js
├── README.md
├── docs/screenshots/
├── lib/chart.umd.min.js
├── assets/
│   ├── a-lospits-logo.png
│   ├── icons/
│   └── vehicles/
├── css/
└── js/
    ├── app.js
    ├── router/
    ├── data/
    ├── db/
    ├── domain/
    ├── utils/
    └── components/
```

## PWA

El manifest configura nombre, inicio, modo independiente, tema y iconos. El Service Worker conserva una caché de la carcasa principal de la aplicación y los recursos locales. La caché se controla por versión para reemplazar recursos obsoletos.

Los iconos instalables están disponibles en `assets/icons/icon-192.png` y `assets/icons/icon-512.png`. Las ilustraciones de vehículos están en `assets/vehicles/`.

## Capturas

Las capturas entregables se deben guardar en `docs/screenshots/`. Consulte [docs/screenshots/README.md](docs/screenshots/README.md) para la lista de vistas recomendada.
