import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { adapter } from '../main';
import { agents } from '../agents';
import { AdapterSystemPromptState } from 'tool-ms/dist/lib/Adapter';
import { manager } from '../main';

export const DelegateInputSchema = z.object({
    agentName: z.enum(['software_engineer', 'qa_specialist']).describe('The name of the specialized agent to delegate to.'),
    task: z.string().describe('The specific instructions for the agent.'),
    context: z.string().optional().nullable().describe('Relevant background information or file paths.'),
});
export type DelegateInput = z.infer<typeof DelegateInputSchema>;

export const DelegateOutputSchema = z.object({
    result: z.string().describe('The final response from the specialized agent.'),
});
export type DelegateOutput = z.infer<typeof DelegateOutputSchema>;

export const DelegateAction: ServiceAction<DelegateInput, DelegateOutput> = {
    name: 'agent.delegate',
    version: 1,
    description: 'Delegates a specific sub-task to a specialized agent (Engineer or QA).',
    domain: 'agent',
    tags: ['agent', 'orchestration'],
    input: DelegateInputSchema,
    output: DelegateOutputSchema,
    rest: {
        method: 'POST',
        path: '/agent/delegate',
    },
    handler: async (ctx: Context<DelegateInput>): Promise<DelegateOutput> => {
        const { agentName, task, context } = ctx.params;

        const agent = agents[agentName];
        if (!agent) {
            throw new Error(`Agent ${agentName} not found`);
        }

        // We create a fresh state for the sub-agent to keep contexts clean
        const state: AdapterSystemPromptState = {
            messages: [],
            model: agent.model,
            ctx: ctx,
        };

        // 1. Add System Prompt
        if (agent.systemPrompt) {
            state.messages.push({
                role: 'system',
                content: agent.systemPrompt,
            });
        }

        // 2. Load Agent Tools
        if (agent.actions) {
            state.actions = [];
            for (const actionName of agent.actions) {
                // Prevent infinite recursion: Sub-agents cannot delegate
                if (actionName === 'agent.delegate') continue;

                const service = manager.get(actionName);
                if (service) {
                    state.actions.push(service);
                }
            }
        }

        // 3. Construct User Prompt
        const fullPrompt = context
            ? `CONTEXT:\n${context}\n\nTASK:\n${task}`
            : task;


        ctx.log(`Delegating task to ${agentName}:`);
        ctx.log(fullPrompt);

        state.messages.push({
            role: 'user',
            content: fullPrompt,
        });

        // 4. Execute Agent Loop
        const result = await adapter.prompt(state);

        console.log('Delegate result:');
        console.dir(result, { depth: null });

        // 5. Extract the final text response
        const lastMessage = result.message.content || "Task completed, but no text output provided.";

        return {
            result: lastMessage
        };
    },
};