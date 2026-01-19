# School Attendance Backend
This is a Node.js backend application built with Hono.js and Prisma, designed to manage school attendance with a PostgreSQL database. It supports QR code generation, SMS notifications, and student tracking.





## Scenario 1: Using Docker Compose (App + Database)
This scenario runs both the Hono.js app and PostgreSQL in Docker containers.

### Steps
Start the Services

```bash
docker-compose up --build

```


Builds and starts the app (port 3000) and PostgreSQL (port 5432).
The app will automatically restart on code changes due to tsx watch.
Run Prisma Migrations

In a new terminal, apply the Prisma migrations:
```bash
docker-compose exec app npx prisma migrate dev

```
### Access the App

URL: http://localhost:3000
Test endpoints as defined in src/index.ts.
### Stop the Services

```bash
docker-compose down

```


Add -v to remove volumes (e.g., database data): docker-compose down -v.
Notes
Persistent database data is stored in the postgres_data volume.
The DATABASE_URL is set in docker-compose.yml and doesn't require a local .env file unless overridden.




## Scenario 2: Using Docker PostgreSQL + Local App
This scenario runs PostgreSQL in a Docker container and the Hono.js app locally on your machine.

### Steps
### Start PostgreSQL with Docker

./run-docker-db.sh  or bash run-docker-db.sh or manually run the docker run for windows

PostgreSQL will start on localhost:5432.
The script outputs the DATABASE_URL.
Run Prisma Migrations

### Set the DATABASE_URL from the script output and apply migrations:

```bash
export DATABASE_URL="postgresql://postgres:postgres@localhost:5432/school_db?schema=public"
npx prisma migrate dev

```
Alternatively, ensure your .env file has the correct DATABASE_URL.

### Start the App Locally
```bash
npm run dev

```


The app runs on http://localhost:3000 and restarts on code changes via tsx watch.
Stop PostgreSQL

### Stop the Docker container:

```bash
docker stop school_postgres

```


### To remove it:
```bash

 docker rm school_postgres.
 rm -rf ./postgres_data.

 ```


## Prisma Commands
```bash
# Generate Prisma Client:

npx prisma generate
# Create a new migration:

npx prisma migrate dev --name migration_name
# View the database:

npx prisma studio
```


# Attendance Controller and Routes


* POST /attendance/check-in { "qrCode": "encrypted_payload" }
* POST /attendance/check-out { "qrCode": "encrypted_payload" }
* DELETE /attendance/check-in { "attendanceId": "uuid" }
* DELETE /attendance/check-out { "attendanceId": "uuid" }
* PATCH /attendance/update { "attendanceId": "uuid", "checkInTime": "ISODate", "checkOutTime": "ISODate|null" }*