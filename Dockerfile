FROM python:3.12-alpine
WORKDIR /app
COPY server.py .
COPY static ./static
ENV DATA=/data PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["python", "server.py"]
