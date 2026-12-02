
from sentence_transformers import SentenceTransformer

from app.config import EMBEDDING_MODEL


model = SentenceTransformer(
    EMBEDDING_MODEL,
    local_files_only=True
)


def generate_embedding(text):
    embedding = model.encode(text)
    return embedding.tolist()


def generate_embeddings(texts):
    embeddings = model.encode(texts)
    return embeddings.tolist()
