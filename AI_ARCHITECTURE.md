# AI architecture

Implementation is scheduled after verified catalog data and authoritative pricing, booking and review services. The assistant will use read-only tools scoped to the signed-in actor. Prices and availability will come from live services. Text retrieval will use published, licensed sources with source IDs, versioned chunks and scope checks.

The initial architecture uses provider adapters for generation and embeddings, lexical and Atlas vector retrieval, structured output checks, source validation and deterministic search fallback. Generation will be bounded by prompt version, timeout and token budget. Booking and payment actions remain explicit user workflows. See the RAG pipeline and evaluation gates in [PLAN.md](PLAN.md).
