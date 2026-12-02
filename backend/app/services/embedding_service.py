from threading import Lock

from sentence_transformers import SentenceTransformer

from app.config import EMBEDDING_MODEL

_model = None
_model_lock = Lock()


def get_embedding_model():
    global _model
    if _model is None:
        with _model_lock:
            if _model is None:
                _model = SentenceTransformer(
                    EMBEDDING_MODEL,
                    local_files_only=True,
                )
    return _model


def generate_embedding(text):
    embedding = get_embedding_model().encode(text)
    return embedding.tolist()


def generate_embeddings(texts):
    embeddings = get_embedding_model().encode(texts)
    return embeddings.tolist()
