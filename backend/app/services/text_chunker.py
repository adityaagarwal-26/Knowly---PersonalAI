import tiktoken

encoding = tiktoken.encoding_for_model("gpt-4o-mini")

def chunk_text(text, chunk_size=500, overlap=75):

    if chunk_size <= 0:
        raise ValueError("Chunk size must be positive")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("Overlap must be between 0 and chunk size")

    # Convert text into tokens
    tokens = encoding.encode(text)

    chunks = []

    # Calculate movement between chunks
    step = chunk_size - overlap

    # Divide tokens into chunks
    for start in range(0, len(tokens), step):

        end = min(start + chunk_size, len(tokens))

        chunk_tokens = tokens[start:end]

        # Convert tokens back into text
        chunk_content = encoding.decode(chunk_tokens)

        chunks.append({
            "chunk_index": len(chunks),
            "text": chunk_content,
            "token_count": len(chunk_tokens)
        })

        # Stop after processing the final chunk
        if end == len(tokens):
            break

    return chunks
