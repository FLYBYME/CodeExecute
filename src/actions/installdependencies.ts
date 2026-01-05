import { ServiceAction, Context } from 'tool-ms';
import { z } from 'zod';
import { manager } from '../main';
import { DockerSandbox, TypeScriptCompiler, VirtualFileSystem } from 'vfs';
import path from 'path';

async function getLatestVersion(packageName: string): Promise<string> {
    const registryUrl = `https://registry.npmjs.org/${packageName}/latest`;

    try {
        const response = await fetch(registryUrl);

        if (!response.ok) {
            if (response.status === 404) {
                throw new Error(`Package "${packageName}" not found.`);
            }
            throw new Error(`Failed to fetch version: ${response.statusText}`);
        }

        const data = await response.json();
        return data.version;
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`Error fetching package version: ${error.message}`);
        }
        throw error;
    }
}

export const InstallDependenciesInputSchema = z.object({
    package: z.string().describe('The package to install'),
    dev: z.boolean().describe('Whether to install as a dev dependency'),
});
export type InstallDependenciesInput = z.infer<typeof InstallDependenciesInputSchema>;

export const InstallDependenciesOutputSchema = z.object({
    success: z.boolean().describe('Whether the installation was successful'),
    stdout: z.array(z.string()).describe('Standard output'),
    stderr: z.array(z.string()).describe('Standard error'),
    error: z.array(z.string()).nullable().optional().describe('Error message if installation failed'),
});
export type InstallDependenciesOutput = z.infer<typeof InstallDependenciesOutputSchema>;

export const InstallDependenciesAction: ServiceAction<InstallDependenciesInput, InstallDependenciesOutput> = {
    name: 'codebases.install_dependencies',
    version: 1,
    description: 'Installs dependencies for a codebase',
    domain: 'install_dependencies',
    tags: ['install_dependencies'],
    input: InstallDependenciesInputSchema,
    output: InstallDependenciesOutputSchema,
    rest: {
        method: 'POST',
        path: '/codebases/install_dependencies',
    },
    handler: async (ctx: Context<InstallDependenciesInput>): Promise<InstallDependenciesOutput> => {
        const { package: packageName } = ctx.params;
        const codebaseID = ctx.metadata.codebaseID;
        if (!codebaseID) {
            ctx.log('Codebase ID not found');
            throw new Error('Codebase ID not found');
        }

        ctx.log(`Installing dependencies for codebase: ${codebaseID} ${packageName}`);

        const outputDir = path.resolve(process.env.CODEBASES_DIR || './codebases');
        const pkgRoot = path.join(outputDir, codebaseID);

        const docker = new DockerSandbox();
        const vfs = new VirtualFileSystem('/');

        await vfs.loadFromDisk(path.join(outputDir, `${codebaseID}.json`));

        const packageJson = await vfs.read('/package.json');
        if (!packageJson) {
            throw new Error('package.json not found');
        }

        const latestVersion = await getLatestVersion(packageName);

        const packageJsonContent = JSON.parse(packageJson.content);

        if (ctx.params.dev) {
            packageJsonContent.devDependencies = packageJsonContent.devDependencies || {};
            packageJsonContent.devDependencies[packageName] = latestVersion;
        } else {
            packageJsonContent.dependencies = packageJsonContent.dependencies || {};
            packageJsonContent.dependencies[packageName] = latestVersion;
        }

        await vfs.write('/package.json', JSON.stringify(packageJsonContent));
        await vfs.saveToDisk(path.join(outputDir, `${codebaseID}.json`));

        const installResult = await docker.installDependencies(pkgRoot, packageJson.content);

        return {
            success: true,
            stdout: installResult.stdout,
            stderr: installResult.stderr,
            error: null
        };
    },
};