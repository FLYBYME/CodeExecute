# CodeExecute: Multi-Agent TypeScript Execution Framework

## Overview

**CodeExecute** is an advanced multi-agent system designed to create, manage, and execute TypeScript codebases within isolated virtual environments. It combines a Virtual File System (VFS), TypeScript compilation, Docker-based sandboxing, and an intelligent agent orchestration layer to provide a complete development environment that can be programmatically controlled through natural language or API calls.

## The Big Idea

The core concept is to build a **self-contained development environment** where AI agents can collaboratively write, compile, execute, and verify code without touching the host file system. This creates a safe, versioned, and reproducible workspace perfect for:

- **AI-driven development**: Let language models write and test code autonomously
- **Code experimentation**: Run untrusted or experimental code safely
- **Multi-agent collaboration**: Orchestrate specialized agents (engineers, QA specialists) working together
- **Version-controlled execution**: Every codebase state is tracked with git-like semantics
- **Remote development**: Execute code in isolated sandboxes with full persistence

## Theoretical Foundation

### 1. **Virtual File System (VFS)**
At the heart of the system is a complete in-memory file system that:
- Mimics a real disk with hierarchical directories and files
- Supports git-like version control (commits, branches, merging, checkout)
- Persists to disk as JSON snapshots for durability
- Respects `.gitignore` patterns for selective file operations
- Enables complete isolation from the host system

**Theory**: By decoupling the file system from the physical disk, we gain:
- **Reproducibility**: Exact state snapshots can be loaded/saved
- **Versioning**: Every change is tracked and reversible
- **Safety**: No risk of corrupting the host environment
- **Portability**: Entire codebases can be serialized and transferred

### 2. **TypeScript Compilation Engine**
An in-memory TypeScript compiler that:
- Compiles source files from the VFS (typically in `/src`)
- Outputs JavaScript to a virtual output directory (typically `/out`)
- Provides detailed diagnostics without requiring Node.js installation in the container
- Enables instant feedback loops for code validation

**Theory**: Compilation as a service allows:
- **Instant validation**: Check code correctness before execution
- **Separation of concerns**: Compilation happens independently of execution
- **Rich diagnostics**: Detailed error messages guide iterative improvement

### 3. **Docker Sandbox Execution**
A secure execution environment that:
- Runs compiled JavaScript in isolated Docker containers
- Provides stdout/stderr capture for observability
- Enforces timeouts to prevent runaway processes
- Completely isolates code execution from the host

**Theory**: Sandboxed execution provides:
- **Security**: Untrusted code cannot escape the container
- **Resource control**: Memory and CPU limits prevent abuse
- **Clean state**: Each execution starts fresh
- **Reproducibility**: Same code + same environment = same results

### 4. **Multi-Agent Orchestration**
A role-based agent system where:
- **Orchestrator**: The "brain" that plans and delegates tasks
- **Software Engineer**: The "hands" that write and modify code
- **QA Specialist**: The "eyes" that verify and test code

Each agent has:
- A specialized system prompt defining its role
- Access to a curated set of tools/actions
- Contextual awareness through metadata (codebase ID, session state)

**Theory**: Specialization enables:
- **Modularity**: Each agent focuses on what it does best
- **Scalability**: New agent types can be added without modifying existing ones
- **Safety**: Orchestrator cannot directly write files, preventing accidental overwrites
- **Clarity**: Each agent's responsibilities are well-defined

## Ultimate Goal

The ultimate vision for CodeExecute is to create a **fully autonomous development environment** where:

1. **Natural Language → Working Code**: Users describe what they want, and the system produces tested, working implementations
2. **Self-Healing Systems**: QA agents detect issues, and engineer agents automatically fix them
3. **Collaborative Intelligence**: Multiple specialized agents work in concert, each contributing their expertise
4. **Zero-Trust Execution**: All code runs in isolated sandboxes, making the system safe for untrusted input
5. **Complete Auditability**: Every change is versioned, every execution is logged, every decision is traceable
6. **Reproducible Environments**: Codebases can be checkpointed, shared, and restored with perfect fidelity

### Long-Term Applications

- **AI Code Assistants**: Give users an AI that can truly understand, write, and test code end-to-end
- **Educational Platforms**: Safe environments for students to learn programming
- **Automated Testing**: Generate and execute test cases automatically
- **Code Generation Services**: API-driven code creation with built-in validation
- **Research**: Study how multiple AI agents collaborate on complex engineering tasks
- **DevOps Automation**: Self-modifying systems that evolve based on requirements

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        Client                           │
│  (Terminal UI / HTTP API / Chat Interface)              │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│                  Service Manager                        │
│  (Registers actions, handles routing, manages sessions) │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        ▼            ▼            ▼
   ┌─────────┐  ┌────────┐  ┌─────────┐
   │  Chat   │  │  VFS   │  │Codebases│
   │ Actions │  │Actions │  │ Actions │
   └─────────┘  └────────┘  └─────────┘
        │            │            │
        └────────────┼────────────┘
                     ▼
         ┌───────────────────────┐
         │    Agent Adapter      │
         │ (Connects LLM to      │
         │  tools/actions)       │
         └───────────┬───────────┘
                     │
         ┌───────────┼──────────┐
         ▼           ▼          ▼
   ┌──────────┐ ┌──────┐ ┌──────────┐
   │Orchestr. │ │Engr. │ │    QA    │
   │  Agent   │ │Agent │ │  Agent   │
   └──────────┘ └──────┘ └──────────┘
         │           │          │
         └───────────┼──────────┘
                     ▼
         ┌───────────────────────┐
         │  Virtual File System  │
         │   (In-Memory Git)     │
         └───────────┬───────────┘
                     │
         ┌───────────┼──────────┐
         ▼           ▼          ▼
   ┌──────────┐ ┌──────┐ ┌──────────┐
   │TypeScript│ │Docker│ │   Disk   │
   │Compiler  │ │Sbox  │ │Snapshots │
   └──────────┘ └──────┘ └──────────┘
```

## Core Components

### Actions (Service Layer)

1. **VFS Actions** (`vfs.ts`): Initialize, list, and remove codebases; commit, checkout, branch, merge operations
2. **File System Actions** (`filesystem.ts`): Read/write files, list directories within a VFS
3. **Compilation Actions** (`compile.ts`): Compile TypeScript files and return diagnostics
4. **Code Interpreter Actions** (`codeinterpreter.ts`): Execute TypeScript code in Docker sandboxes
5. **Chat Actions** (`chat.ts`): Manage conversational sessions with the orchestrator agent
6. **Delegate Actions** (`delegate.ts`): Route tasks from the orchestrator to specialized agents

### Agent System

Defined in `agents.ts`, each agent has:
- **Model**: The LLM to use (e.g., `qwen3:4b-instruct`)
- **System Prompt**: Role definition and operational guidelines
- **Actions**: Allowed tools (prevents privilege escalation)

**Agent Workflow**:
1. User sends a request to the Orchestrator
2. Orchestrator analyzes the request and reads the file system
3. Orchestrator delegates coding tasks to the Software Engineer
4. Software Engineer writes/modifies code and self-verifies with compilation
5. Orchestrator delegates testing to the QA Specialist
6. QA Specialist runs the code and reports results
7. Orchestrator synthesizes the results and responds to the user

### Virtual File System

Powered by the `vfs` package:
- Stores files as objects with content, metadata, and hashes
- Implements git-like objects (blobs, trees, commits)
- Supports branching and merging with conflict detection
- Honors `.gitignore` for filtering operations

### TypeScript Compiler

In-memory compilation using TypeScript's compiler API:
- Reads source files from VFS
- Outputs compiled JavaScript to VFS
- Returns detailed diagnostics for errors
- No filesystem I/O needed

### Docker Sandbox

Executes code in ephemeral containers:
- Mounts the compiled output
- Captures stdout/stderr
- Enforces timeouts
- Cleans up automatically

## Key Features

✅ **Isolated Execution**: Code runs in Docker containers, never on the host  
✅ **Version Control**: Full git-like semantics (commits, branches, merges)  
✅ **Type Safety**: TypeScript compilation catches errors before execution  
✅ **Multi-Agent System**: Orchestrator coordinates specialized agents  
✅ **Persistent Snapshots**: Codebases saved as JSON for reproducibility  
✅ **RESTful API**: All actions exposed via HTTP endpoints  
✅ **Interactive Terminal**: Chat-based interface for development  
✅ **Atomic Operations**: Each action is self-contained and reversible  
✅ **Composability**: Actions can be chained programmatically  

## How It Works (Example Flow)

### User Request: "Create a utility function to reverse a string"

1. **User** → Sends prompt via chat interface
2. **Orchestrator Agent** → Analyzes request, reads `/src` directory
3. **Orchestrator Agent** → Delegates to **Software Engineer**: "Write a string reversal utility in `/src/utils.ts`"
4. **Software Engineer** → Reads existing `/src/utils.ts` (if any)
5. **Software Engineer** → Writes updated code with `fs.writefile`
6. **Software Engineer** → Runs `codebases.compile` to verify syntax
7. **Software Engineer** → Returns result to Orchestrator
8. **Orchestrator Agent** → Delegates to **QA Specialist**: "Test the reversal function"
9. **QA Specialist** → Writes test code in `/src/agent.ts`
10. **QA Specialist** → Executes with `codebases.code_interpreter`
11. **QA Specialist** → Returns test output to Orchestrator
12. **Orchestrator Agent** → Synthesizes results and responds to user: "✓ String reversal function created and tested successfully"

### Behind the Scenes:
- All file operations happen in the VFS (no actual files created)
- Compilation happens in-memory using TypeScript API
- Execution happens in a Docker container
- The entire codebase state is serialized to `codebases/{uuid}.json`
- Version control allows rollback if needed

## Use Cases

### 1. AI-Powered Development Assistant
Users can chat with the system to build applications, and the agents handle all the implementation details.

### 2. Code Sandboxing Service
Run untrusted code submissions safely (e.g., for coding challenges, educational platforms).

### 3. Automated Testing Playground
Generate and execute test cases without polluting the host environment.

### 4. Collaborative Agent Research
Study how multiple AI agents with different expertise collaborate on complex tasks.

### 5. Version-Controlled Experimentation
Try different approaches with full ability to rollback and compare.

## Technology Stack

- **Language**: TypeScript
- **Runtime**: Node.js
- **Service Framework**: `tool-ms` (micro-service orchestration)
- **VFS & Compiler**: Custom `vfs` package
- **Containerization**: Docker
- **LLM Integration**: Adapter pattern for pluggable models
- **Schema Validation**: Zod
- **Version Control**: Git-like implementation in the VFS

## Getting Started

### Prerequisites
- Node.js (v18+)
- Docker (for sandboxed execution)
- LLM API endpoint (e.g., Ollama with `qwen3:4b-instruct`)

### Installation
```bash
npm install
```

### Environment Setup
Create a `.env` file with:
```env
CODEBASES_DIR=./codebases
OLLAMA_BASE_URL=http://localhost:11434
```

### Running the System

**Start the API Server**:
```bash
npx ts-node src/main.ts
```
This starts the HTTP server on port 3000 with all actions registered.

**Start the Chat Client**:
```bash
npx ts-node src/client.ts
```
This launches an interactive terminal where you can chat with the orchestrator.

### Creating a Codebase
1. Run the client
2. Select "init" to create a new codebase
3. A UUID-based codebase is created with a basic structure

### Interacting with Agents
Simply type your request in the terminal, and the orchestrator will coordinate the engineer and QA agents to fulfill it.

## API Endpoints

All actions are exposed via REST API at `http://localhost:3000/api`:

### VFS Management
- `POST /api/vfs/init` - Create a new codebase
- `POST /api/vfs/list` - List all codebases
- `POST /api/vfs/remove` - Delete a codebase
- `POST /api/vfs/status` - Git-like status
- `POST /api/vfs/commit` - Create a commit
- `POST /api/vfs/checkout` - Checkout a ref
- `POST /api/vfs/log` - View commit history
- `POST /api/vfs/branch/create` - Create a branch
- `POST /api/vfs/branch/delete` - Delete a branch
- `POST /api/vfs/merge` - Merge branches

### File Operations
- `POST /api/fs/readdir` - List directory contents
- `POST /api/fs/readfile` - Read file contents
- `POST /api/fs/writefile` - Write file contents
- `POST /api/vfs/delete` - Delete a file

### Code Operations
- `POST /api/compile` - Compile TypeScript files
- `POST /api/codebases/code_interpreter` - Execute TypeScript code

### Agent Operations
- `POST /api/agents/chat` - Chat with the orchestrator
- `POST /api/agents/clearSession` - Reset conversation state
- `POST /api/agent/delegate` - Delegate to a specialized agent

## Future Enhancements

### Short-Term
- **Streaming responses**: Real-time tool execution feedback
- **Multi-language support**: Python, JavaScript, Go sandboxes
- **Enhanced diagnostics**: Better error messages and suggestions
- **File watching**: Auto-compile on changes
- **Diff visualization**: Show changes between commits

### Medium-Term
- **Parallel execution**: Multiple agents working simultaneously
- **Agent learning**: Agents that improve from past interactions
- **Custom agent creation**: Users define their own specialized agents
- **Collaborative editing**: Multiple users sharing a codebase
- **Resource limits**: Fine-grained control over CPU/memory/storage

### Long-Term
- **Distributed execution**: Codebases spanning multiple machines
- **Autonomous debugging**: Agents that detect and fix their own bugs
- **Code review agents**: Specialized agents for security, performance, style
- **Self-evolving system**: Agents modify the framework itself
- **Production deployment**: Codebases deployed directly from the VFS

## Philosophy

**Safety First**: Isolation at every layer ensures the system cannot harm the host.

**Composability**: Every action is atomic and can be combined in novel ways.

**Transparency**: All operations are logged and reversible.

**Specialization**: Agents do one thing exceptionally well.

**Human-in-the-Loop**: Users retain ultimate control while delegating complexity.

**Reproducibility**: Identical inputs always produce identical outputs.

## Contributing

This is an experimental research project exploring the intersection of AI agents, code execution, and virtual environments. Contributions, ideas, and feedback are welcome!

## License

[Specify your license here]

---

**Built with the vision of autonomous software development, one agent at a time.**
