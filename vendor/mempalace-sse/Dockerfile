FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --default-timeout=120 --retries 5 -r requirements.txt
COPY server.py auth.py ./
COPY entrypoint.sh .
RUN chmod +x entrypoint.sh
EXPOSE 3334
ENTRYPOINT ["./entrypoint.sh"]
