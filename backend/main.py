from fastapi import FastAPI

app = FastAPI(title="ProblemMatch API")


@app.get("/")
def read_root():
    """Return a status message confirming the API is running."""
    return {"message": "ProblemMatch API is running"}


@app.get("/health")
def health_check():
    """Return a simple healthy status."""
    return {"status": "healthy"}
