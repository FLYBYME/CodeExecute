import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';
import path from 'path';


export const CompileInputSchema = z.object({

});
export type CompileInput = z.infer<typeof CompileInputSchema>;

export const CompileOutputSchema = z.object({
    success: z.boolean(),
    diagnostics: z.array(z.string()),
});
export type CompileOutput = z.infer<typeof CompileOutputSchema>;

export const CompileAction: ServiceAction<CompileInput, CompileOutput> = {
    name: 'codebases.compile',
    version: 1,
    description: 'Compiles the TypeScript files within a given codebase and returns any compilation diagnostics.',
    domain: 'compile',
    tags: ['compile'],
    input: CompileInputSchema,
    output: CompileOutputSchema,
    rest: {
        method: 'POST',
        path: '/compile',
    },
    handler: async (ctx: Context<CompileInput>): Promise<CompileOutput> => {
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            ctx.log('Codebase ID not found in metadata');
            throw new Error('Codebase ID not found');
        }

        ctx.log('Starting compilation');

        const outputDir = path.resolve(process.env.CODEBASES_DIR || './codebases');
        const pkgRoot = path.join(outputDir, codebaseID);

        const vfs = new VirtualFileSystem('/');
        const compiler = new TypeScriptCompiler(vfs, pkgRoot, { rootDir: '/' });

        ctx.log('Loading virtual file system from disk');
        await vfs.loadFromDisk(path.join(outputDir, `${codebaseID}.json`));

        const compileResult = await compiler.compileFiles();

        if (compileResult.success) {
            ctx.log('Compilation successful');
        } else {
            ctx.log('Compilation failed');
        }


        return {
            success: compileResult.success,
            diagnostics: compileResult.diagnostics,
        };
    },
};