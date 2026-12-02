from app.database.database import (
    initialize_database,
    add_document,
    get_all_documents,
    update_document_status,
    update_chunk_count
)


# Step 1: Initialize database
initialize_database()

print("Database initialized successfully!")


# Step 2: Insert document
document_id = add_document(
    "computer_networks.pdf",
    "pdf",
    "uploads/computer_networks.pdf"
)

print("Document added. ID:", document_id)


# Step 3: Update status
update_document_status(document_id, "completed")


# Step 4: Update chunk count
update_chunk_count(document_id, 15)


# Step 5: Retrieve all documents
documents = get_all_documents()

print("\nStored Documents:")

for document in documents:
    print(document)
