#!/bin/bash

# Configuration
CONTAINER_NAME="school_postgres"
DB_USER="postgres"
DB_PASSWORD="postgres"
DB_NAME="school_db"
DB_PORT="5432"
DATA_DIR="./postgres_data" # Local directory for persistent data

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed. Please install Docker first.${NC}"
    echo "See: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if the container is already running
if [ "$(docker ps -q -f name=$CONTAINER_NAME)" ]; then
    echo -e "${RED}Container '$CONTAINER_NAME' is already running.${NC}"
    echo "To stop it, run: docker stop $CONTAINER_NAME"
    exit 1
fi

# Check if the container exists but is stopped
if [ "$(docker ps -aq -f name=$CONTAINER_NAME)" ]; then
    echo "Removing stopped container '$CONTAINER_NAME'..."
    docker rm $CONTAINER_NAME
fi

# Create data directory if it doesn't exist
if [ ! -d "$DATA_DIR" ]; then
    echo "Creating data directory at $DATA_DIR..."
    mkdir -p "$DATA_DIR"
fi

# Run PostgreSQL container
echo "Starting PostgreSQL container '$CONTAINER_NAME'..."
docker run \
  --name "$CONTAINER_NAME" \
  -e POSTGRES_USER="$DB_USER" \
  -e POSTGRES_PASSWORD="$DB_PASSWORD" \
  -e POSTGRES_DB="$DB_NAME" \
  -p "$DB_PORT:5432" \
  -v "$PWD/$DATA_DIR:/var/lib/postgresql/data" \
  -d \
  postgres:15

# Wait for PostgreSQL to be ready
echo "Waiting for PostgreSQL to be ready..."
until docker exec "$CONTAINER_NAME" pg_isready -U "$DB_USER" 2>/dev/null; do
    echo "PostgreSQL is not ready yet, waiting..."
    sleep 1
done

# Output connection details
echo -e "${GREEN}PostgreSQL is running in Docker container '$CONTAINER_NAME'${NC}"
echo "Host: localhost"
echo "Port: $DB_PORT"
echo "Database: $DB_NAME"
echo "User: $DB_USER"
echo "Password: $DB_PASSWORD"
echo "DATABASE_URL: postgresql://$DB_USER:$DB_PASSWORD@localhost:$DB_PORT/$DB_NAME?schema=public"
echo "To stop the container, run: docker stop $CONTAINER_NAME"
echo "To remove the container, run: docker rm $CONTAINER_NAME"