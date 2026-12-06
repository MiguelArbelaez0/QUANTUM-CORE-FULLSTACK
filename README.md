# Quantum Core

Aplicación académica de Miguel Arbeláez Vallejo para registrar transacciones y consultar el saldo en pesos colombianos. El panel permite crear, editar y eliminar movimientos. Los créditos aumentan el saldo, los débitos lo reducen y las transferencias se cuentan sin cambiar el total.

![Panel de Quantum Core con una transacción de ejemplo y el saldo calculado](docs/images/dashboard.png)

## Tecnologías

| Componente | Implementación |
| --- | --- |
| Interfaz | React, Vite y Nginx. Los formularios validan los importes y muestran los errores de la API. |
| API REST | Python, Flask y Gunicorn. Valida los movimientos y rechaza códigos duplicados. |
| Persistencia | Prisma Client Python y MySQL 8.0. Una migración crea el esquema antes del arranque de la API. |
| Pruebas | Pytest para el backend, Vitest para la interfaz y una prueba integral con Docker Compose. |

## Instalar desde cero

Se necesita Docker con Compose v2 y acceso a internet para la primera compilación. Python 3 permite generar las claves locales y ejecutar la prueba integral. Los puertos locales 3318, 5018 y 5178 deben estar libres.

~~~sh
git clone https://github.com/MiguelArbelaez0/QUANTUM-CORE-FULLSTACK.git
cd QUANTUM-CORE-FULLSTACK
python scripts/init_env.py
docker compose up --build -d
docker compose ps
~~~

Abre [el panel](http://localhost:5178). Debe aparecer conectado a la API, con una lista vacía en una instalación nueva. Puedes [consultar los movimientos](http://127.0.0.1:5018/api/transacciones/) o [comprobar la salud de la API](http://127.0.0.1:5018/health).

El script crea un archivo local `.env` con dos contraseñas aleatorias. Si tu sistema usa `python3`, sustituye `python` por `python3`. También puedes copiar `.env.example` a `.env` y asignar a cada variable un valor hexadecimal aleatorio distinto de al menos 32 caracteres. Conserva ese archivo mientras uses el volumen de datos.

Compose crea una base propia y limita los puertos a la interfaz local. La API usa una cuenta de aplicación. Para detener el proyecto y conservar los movimientos, ejecuta `docker compose stop`. Puedes volver a iniciarlo con `docker compose up -d`.

## Probar la instalación

~~~sh
python scripts/verify_compose.py
~~~

La prueba crea otro proyecto de Compose con puertos, credenciales y un volumen temporales. Comprueba la migración sobre una base vacía, las operaciones de alta, consulta, edición y eliminación, el rechazo de duplicados y el cálculo del saldo. Reinicia MySQL, la API y la interfaz y comprueba que los datos sigan disponibles. Al terminar, retira los contenedores, la red y el volumen de prueba.

## Alcance

Es una demostración local de desarrollo full stack. La API admite montos enteros en COP y no incorpora autenticación de usuarios. Úsala con datos de ejemplo.

[GitHub de Miguel Arbeláez Vallejo](https://github.com/MiguelArbelaez0) · [Portafolio](https://miguel-arbelaez-portfolio.onrender.com/)
