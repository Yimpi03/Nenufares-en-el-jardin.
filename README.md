# Nenúfares en el Jardín

Plataforma web de comercio electrónico y reservación de eventos, desarrollada como proyecto de residencia profesional. Facilita la consulta del catálogo de plantas acuáticas, la gestión de pedidos y la administración de talleres y eventos.

## Funcionalidades

- Catálogo de productos con información, precios y disponibilidad.
- Registro e inicio de sesión de clientes.
- Carrito de compras y gestión de pedidos.
- Reservación de eventos y talleres presenciales o virtuales.
- Gestión de proveedores y contenido de la página.
- Panel administrativo para gestionar los productos, inventario, pedidos, eventos y entradas QR.
- Recuperación de contraseña mediante códigos enviados por correo electrónico.

## Tecnologías

| Componente | Tecnología |
| --- | --- |
| Interfaz de usuario | React, Vite, JavaScript, JSX y CSS |
| Servidor y API | Node.js y Express |
| Base de datos | PostgreSQL |
| Control de versiones | Git y GitHub |
| Alojamiento | Render |
| Correo de recuperación | API de Gmail y OAuth 2.0 |

## Organización del repositorio

- `main`: rama principal del repositorio.
- [`render-postgres`](https://github.com/Yimpi03/Nenufares-en-el-jardin./tree/render-postgres): versión utilizada para el despliegue en Render, con la API, PostgreSQL y las funcionalidades actualizadas.

**Para desarrollar, revisar o ejecutar la versión desplegada, utiliza la rama `render-postgres`.**

## Instalación y ejecución local

Requisitos: Node.js con npm, Git y una instancia de PostgreSQL.

1. Clona el repositorio y selecciona la rama de despliegue:

   ```bash
   git clone https://github.com/Yimpi03/Nenufares-en-el-jardin.
   cd Nenufares-en-el-jardin.
   git checkout render-postgres
   ```

2. Instala las dependencias:

   ```bash
   npm ci
   npm --prefix Backend ci
   ```

3. Configura las variables de entorno a partir de `Backend/.env.example`. Utiliza una base de datos local de desarrollo y conserva las credenciales fuera del repositorio.

4. Inicia el servidor y la interfaz de usuario en dos terminales independientes:

   ```bash
   npm --prefix Backend run dev
   ```

   ```bash
   npm run dev
   ```

5. Abre la dirección que indique Vite (normalmente http://localhost:5173).

## Documentación técnica

- [Instrucciones de instalación, administración, pruebas y despliegue](https://github.com/Yimpi03/Nenufares-en-el-jardin./blob/render-postgres/README.md).
- [Operación, pagos y envíos](https://github.com/Yimpi03/Nenufares-en-el-jardin./blob/render-postgres/docs/COMERCIO.md).

## Plataforma en línea

[Visitar Nenúfares en el Jardín](https://nenufares-en-el-jardin-3ikt.onrender.com)

## Seguridad

No publiques contraseñas, credenciales de la base de datos, claves de pago ni tokens de correo electrónico. La configuración de producción se gestiona mediante variables de entorno en Render. Los datos de desarrollo y producción son independientes.
