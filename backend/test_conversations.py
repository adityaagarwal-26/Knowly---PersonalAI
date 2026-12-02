from app.database.database import (
    initialize_database,
    create_conversation,
    save_message,
    get_conversation_messages,
    get_all_conversations
)

initialize_database()

# Create a conversation
conversation_id = create_conversation("My First Chat")

# Save messages
save_message(
    conversation_id,
    "user",
    "What is machine learning?"
)

save_message(
    conversation_id,
    "assistant",
    "Machine learning allows computers to learn from data."
)

# Retrieve messages
messages = get_conversation_messages(conversation_id)

print("Conversation ID:", conversation_id)
print("\nMessages:")

for message in messages:
    print(message["role"], ":", message["content"])

print("\nAll Conversations:")
print(get_all_conversations())
