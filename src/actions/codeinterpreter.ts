import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';
import path from 'path';


export const CodeInterpreterInputSchema = z.object({
    code: z.string().describe('The TypeScript code to execute'),
});
export type CodeInterpreterInput = z.infer<typeof CodeInterpreterInputSchema>;

export const CodeInterpreterOutputSchema = z.object({
    success: z.boolean().describe('Whether the code execution was successful'),
    stdout: z.array(z.string()).describe('Standard output'),
    stderr: z.array(z.string()).describe('Standard error'),
    error: z.array(z.string()).nullable().optional().describe('Error message if execution failed'),
});
export type CodeInterpreterOutput = z.infer<typeof CodeInterpreterOutputSchema>;

export const CodeInterpreterAction: ServiceAction<CodeInterpreterInput, CodeInterpreterOutput> = {
    name: 'codebases.code_interpreter',
    version: 1,
    description: 'Executes provided TypeScript code within a sandboxed environment, allowing interaction with a virtual file system and codebase.',
    domain: 'code_interpreter',
    tags: ['code_interpreter'],
    input: CodeInterpreterInputSchema,
    output: CodeInterpreterOutputSchema,
    rest: {
        method: 'POST',
        path: '/codebases/code_interpreter',
    },
    handler: async (ctx: Context<CodeInterpreterInput>): Promise<CodeInterpreterOutput> => {
        const { code } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            ctx.log('Codebase ID not found');
            throw new Error('Codebase ID not found');
        }

        ctx.log(`Executing code for codebase: ${codebaseID}`);

        const outputDir = path.resolve(process.env.CODEBASES_DIR || './codebases');
        const pkgRoot = path.join(outputDir, codebaseID);

        const docker = new DockerSandbox();
        const vfs = new VirtualFileSystem('/');
        const compiler = new TypeScriptCompiler(vfs, pkgRoot, { rootDir: '/' });

        ctx.log('Loading VFS from disk');
        await vfs.loadFromDisk(path.join(outputDir, `${codebaseID}.json`));

        await vfs.write('/src/agent.ts', code);

        ctx.log('Compiling code');
        const compileResult = await compiler.compileFiles();
        if (compileResult.success === false) {
            ctx.log('Compilation failed', { diagnostics: compileResult.diagnostics });
            return {
                success: false,
                stdout: [],
                stderr: [],
                error: compileResult.diagnostics
            };
        }

        ctx.log('Saving VFS to disk');
        await vfs.saveToDisk(path.join(outputDir, `${codebaseID}.json`));

        const entryPoint = vfs.read(`/src/agent.ts`);
        if (!entryPoint) {
            ctx.log('Entry point not found');
            throw new Error("Entry point not found");
        }

        ctx.log('Executing code in sandbox');
        const {
            stderr,
            stdout
        } = await docker.execute({
            vfs,
            entryPoint: entryPoint.path,
            pkgRoot,
            timeoutMs: 30 * 1000,
        });
        ctx.log('Execution finished');

        // delete entry point
        await vfs.delete(entryPoint.path);
        await vfs.saveToDisk(path.join(outputDir, `${codebaseID}.json`));


        return {
            success: true,
            stdout,
            stderr,
            error: null
        };
    },
};