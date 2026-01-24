import { Adapter, HttpClient, Terminal, TerminalCommand } from 'tool-ms';
import crypto from 'crypto';
import { ChatOutput } from './actions/chat';

const DEFAULT_MODEL = 'qwen3:4b-instruct';
const API_URL = 'http://localhost:3000';

class ChatSession {
    private client: HttpClient;
    private term: Terminal;
    private codebaseID: string | null = null;

    constructor() {
        this.client = new HttpClient(API_URL);
        this.term = new Terminal({
            commands: this.getCommands(),
            defaultHandler: (input) => this.handleDefaultChat(input)
        });
    }

    /**
     * Helper to log JSON output consistently
     */
    private logResult(data: any) {
        this.term.log(JSON.stringify(data, null, 2));
    }

    /**
     * Initialization Logic
     */
    async start() {
        try {
            await this.client.load();
            this.term.run();

            this.term.log('Session started. Initializing context...');

            this.codebaseID = await this.selectCodebase();
            this.term.log(`Selected codebase: ${this.codebaseID}`);

            this.term.focusInput();
        } catch (err: any) {
            this.term.error('Initialization Error: ' + err.message);
            process.exit(1);
        }
    }

    /**
     * Helper to select a codebase
     */
    private async selectCodebase(): Promise<string | null> {
        const codebases = await this.client.call('vfs.list', {});
        const choice = await this.term.select('Select a codebase', codebases.codebaseIDs);
        return choice;
    }


    /**
     * Command Definitions
     */
    private getCommands(): TerminalCommand[] {
        return [
            {
                name: 'clear',
                description: 'Reset terminal and session',
                execute: async () => {
                    await this.client.call('agents.clearSession', {});
                    this.term.clear();
                },
                type: 'command'
            },
            {
                name: 'init',
                description: 'Initialize a new codebase',
                execute: async () => {
                    await this.client.call('vfs.init', {

                    });
                },
                type: 'command'
            },
            {
                name: 'list',
                description: 'List all codebases',
                execute: async () => {
                    const result = await this.client.call('vfs.list', {

                    });
                    this.logResult(result);
                },
                type: 'command'
            },
            {
                name: 'remove',
                description: 'Remove a codebase',
                execute: async () => {
                    const codebases = await this.client.call('vfs.list', {});
                    const choice = await this.term.select('Select a codebase', codebases.codebaseIDs);
                    await this.client.call('vfs.remove', { codebaseID: choice });
                    if (choice === this.codebaseID) {
                        this.codebaseID = null;
                        this.term.log('No codebase selected');
                        const choice = await this.selectCodebase();
                        this.codebaseID = choice;
                        this.term.log(`Selected codebase: ${this.codebaseID}`);
                    } else {
                        this.term.log('Removed codebase');
                    }
                },
                type: 'command'
            },
            {
                name: 'select',
                description: 'Select a codebase',
                execute: async () => {
                    const codebases = await this.client.call('vfs.list', {});
                    const choice = await this.term.select('Select a codebase', codebases.codebaseIDs);
                    this.codebaseID = choice;
                    this.term.log(`Selected codebase: ${this.codebaseID}`);
                },
                type: 'command'
            },
            {
                name: 'drive',
                description: 'Drive the project by iterating with the Orchestrator',
                execute: async () => {
                    const codebases = await this.client.call('vfs.list', {});
                    const choice = await this.term.select('Select a codebase', codebases.codebaseIDs);
                    if (!choice) {
                        this.term.log('No codebase selected');
                        return;
                    }

                    const goal = await this.term.prompt('Enter a goal for the project');
                    if (!goal) {
                        this.term.log('No goal entered');
                        return;
                    }

                    await this.client.call('product_owner.drive', {
                        codebaseID: choice,
                        goal: goal,
                        maxIterations: 5
                    });
                },
                type: 'command'
            },
            {
                name: 'step',
                description: 'Get the next instruction from the Product Owner',
                execute: async () => {
                    const codebases = await this.client.call('vfs.list', {});
                    const choice = await this.term.select('Select a codebase', codebases.codebaseIDs);
                    await this.client.call('product_owner.step', {
                        codebaseID: choice,
                        goal: 'Build a website with user authentication and login',
                        history: []
                    });
                },
                type: 'command'
            },
        ];
    }

    private async handleDefaultChat(input: string) {


        const result = await this.client.call<ChatOutput>('agents.chat', {
            prompt: input,
            codebaseID: this.codebaseID,
        });


        for (const message of result.messages) {
            if (message.role === 'assistant') {
                this.term.log('-'.repeat(80));
                this.term.log(message.content || 'No content');
                this.term.log('-'.repeat(80));
                if (message.tool_calls) {
                    for (const toolCall of message.tool_calls) {
                        this.term.log(`Tool call: ${toolCall.function.name}`);
                    }
                }
            }
        }
    }
}

// Start the session
new ChatSession().start();