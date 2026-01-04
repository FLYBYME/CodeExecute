import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';


export const ExecuteInputSchema = z.object({
    command: z.array(z.string()).describe('Command to execute'),
});
export type ExecuteInput = z.infer<typeof ExecuteInputSchema>;

export const ExecuteOutputSchema = z.object({
    success: z.boolean().describe('Whether the command execution was successful'),
    stdout: z.array(z.string()).describe('Standard output'),
    stderr: z.array(z.string()).describe('Standard error'),
    error: z.array(z.string()).nullable().optional().describe('Error message if execution failed'),
});
export type ExecuteOutput = z.infer<typeof ExecuteOutputSchema>;

export const ExecuteAction: ServiceAction<ExecuteInput, ExecuteOutput> = {
    name: 'codebases.execute',
    version: 1,
    description: 'Execute a command in the codebase',
    domain: 'codebases',
    tags: ['codebases'],
    input: ExecuteInputSchema,
    output: ExecuteOutputSchema,
    rest: {
        method: 'POST',
        path: '/codebases/execute',
    },
    handler: async (ctx: Context<ExecuteInput>): Promise<ExecuteOutput> => {
        const { command } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            throw new Error('Codebase ID not found');
        }

        const docker = new DockerSandbox();
        const vfs = new VirtualFileSystem('/');

        const outputDir = process.env.CODEBASES_DIR || './codebases';
        await vfs.loadFromDisk(`${outputDir}/${codebaseID}.json`);

        const {
            stderr,
            stdout
        } = await docker.execute({
            vfs,
            cmd: command,
            timeoutMs: 30 * 1000,
        });

        return {
            success: true,
            stdout,
            stderr,
            error: null
        };
    },
};