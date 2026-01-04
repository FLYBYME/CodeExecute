import { VirtualFileSystem } from "vfs";


const outputDir = process.env.CODEBASES_DIR || './codebases';

export interface Codebase {
    name: string;
    path: string;
    fs: VirtualFileSystem;
    env: Record<string, string>;
    entryPoint: string;
}

export const codebases: Record<string, Codebase> = {
    default: {
        name: 'default',
        path: `${outputDir}/default.json`,
        fs: new VirtualFileSystem('/'),
        env: {},
        entryPoint: '/out/index.js',
    },
};