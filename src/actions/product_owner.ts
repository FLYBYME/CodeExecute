import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager, adapter } from '../main';
import { agents } from '../agents';
import { AdapterSystemPromptState } from 'tool-ms/dist/lib/Adapter';
import { ChatOutput, SessionChatInput } from './chat';

// --- drive ---

export const ProductOwnerDriveInputSchema = z.object({
    goal: z.string().describe('The overall project goal (e.g., "website with auth and login")'),
    codebaseID: z.string().describe('The codebase ID to work on'),
    maxIterations: z.number().describe('How many times the PO should iterate with the Orchestrator'),
});
export type ProductOwnerDriveInput = z.infer<typeof ProductOwnerDriveInputSchema>;

export const ProductOwnerDriveOutputSchema = z.object({
    success: z.boolean(),
    history: z.array(z.any()),
});
export type ProductOwnerDriveOutput = z.infer<typeof ProductOwnerDriveOutputSchema>;

export const drive: ServiceAction<ProductOwnerDriveInput, ProductOwnerDriveOutput> = {
    name: 'product_owner.drive',
    version: 1,
    description: 'The Product Owner drives the project by iterating with the Orchestrator.',
    domain: 'product_owner',
    tags: ['testing', 'automation'],
    input: ProductOwnerDriveInputSchema,
    output: ProductOwnerDriveOutputSchema,
    rest: {
        method: 'POST',
        path: '/product_owner/drive',
    },
    handler: async (ctx: Context<ProductOwnerDriveInput>): Promise<ProductOwnerDriveOutput> => {
        const { goal, codebaseID, maxIterations } = ctx.params;
        ctx.metadata.codebaseID = codebaseID;

        const poAgent = agents['product_owner'];
        const orchestratorAgent = agents['orchestrator'];

        if (!poAgent || !orchestratorAgent) {
            throw new Error('Required agents (product_owner or orchestrator) not found');
        }

        // PO State
        let poState: AdapterSystemPromptState = {
            messages: [
                {
                    role: 'system',
                    content: poAgent.systemPrompt.replace(
                        '*(Note: Continue the specific goal context from the conversation history, such as "Build a CLI Todo App" or "Create a REST API".)*',
                        `THE GOAL: ${goal}`
                    )
                },
                {
                    role: 'user',
                    content: 'Please analyze the codebase and provide instructions for the next step.'
                },
            ],
            model: poAgent.model,
            ctx,
        };
        // Add PO tools
        poState.actions = poAgent.actions.map(name => manager.get(name)!).filter(Boolean);


        for (let i = 0; i < maxIterations; i++) {
            ctx.log(`\n\n[ITERATION ${i + 1}/${maxIterations}] --------------------------------------------------`);

            // 1. Get PO instruction
            ctx.log(`PO: Analyzing codebase...`);
            const poResult = await adapter.prompt(poState);
            const poInstruction = poResult.message.content;

            if (!poInstruction) {
                ctx.log("PO: No instruction provided. Ending loop.");
                break;
            }

            ctx.log(`-----------`);
            ctx.log(`PO to Orchestrator: "${poInstruction}"`);
            ctx.log(`-----------`);

            const orchestratorResult = await ctx.call<SessionChatInput, ChatOutput>('agents.chat', {
                prompt: poInstruction,
                codebaseID,
            });

            ctx.log(`Orchestrator: Working on task...`);
            const orchestratorResponse = orchestratorResult.message.content || "Task completed.";

            ctx.log(`-----------`);
            ctx.log(`Orchestrator Response: "${orchestratorResponse.substring(0, 200)}${orchestratorResponse.length > 200 ? '...' : ''}"`);
            ctx.log(`-----------`);

            // 3. Feed back to PO
            poState.messages.push({
                role: 'user',
                content: `Orchestrator reported back:\n\n${orchestratorResponse}`
            });

            // Clear orchestrator session
            await ctx.call('agents.clearSession', { codebaseID });

            // If the orchestrator thinks it's done and PO has no more steps, it might stop naturally
            // or we look for "DONE" keywords if PO is instructed to say so.
        }

        return { success: true, history: poState.messages };
    }
};

// --- step ---

export const ProductOwnerStepInputSchema = z.object({
    goal: z.string().describe('The overall project goal'),
    codebaseID: z.string().describe('The codebase ID to work on'),
    history: z.array(z.any()).optional().nullable().describe('Previous message history if continuing'),
});
export type ProductOwnerStepInput = z.infer<typeof ProductOwnerStepInputSchema>;

export const ProductOwnerStepOutputSchema = z.object({
    nextInstruction: z.string(),
    history: z.array(z.any()),
});

export type ProductOwnerStepOutput = z.infer<typeof ProductOwnerStepOutputSchema>;

export const step: ServiceAction<ProductOwnerStepInput, ProductOwnerStepOutput> = {
    name: 'product_owner.step',
    version: 1,
    description: 'Get the next instruction from the Product Owner.',
    domain: 'product_owner',
    tags: ['testing'],
    input: ProductOwnerStepInputSchema,
    output: ProductOwnerStepOutputSchema,
    rest: { method: 'POST', path: '/product_owner/step' },
    handler: async (ctx: Context<ProductOwnerStepInput>): Promise<ProductOwnerStepOutput> => {
        const { goal, codebaseID, history } = ctx.params;
        ctx.metadata.codebaseID = codebaseID;

        const poAgent = agents['product_owner'];
        if (!poAgent) throw new Error('product_owner agent not found');

        let poState: AdapterSystemPromptState = {
            messages: history || [
                {
                    role: 'system',
                    content: poAgent.systemPrompt.replace(
                        '*(Note: Continue the specific goal context from the conversation history, such as "Build a CLI Todo App" or "Create a REST API".)*',
                        `THE GOAL: ${goal}`
                    )
                },
            ],
            model: poAgent.model,
            ctx,
        };
        poState.actions = poAgent.actions.map(name => manager.get(name)!).filter(Boolean);

        const poResult = await adapter.prompt(poState);
        poState.messages.push(poResult.message as any);

        return {
            nextInstruction: poResult.message.content || '',
            history: poState.messages,
        };
    }
};
