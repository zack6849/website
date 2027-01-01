import {readFile} from 'node:fs/promises';
import {parse} from '@vue/compiler-sfc';

// Evaluates a component's real Options API script, supplying its imports by
// name. The template is kept as a string so Vue's runtime compiler can render it.
export async function loadComponent(path, dependencies) {
    const url = new URL(`../../../resources/js/components/${path}`, import.meta.url);
    const {descriptor, errors} = parse(await readFile(url, 'utf8'));
    if (errors.length > 0) throw errors[0];
    const script = descriptor.script.content
        .replace(/^import\s+[^;]+;/gm, '')
        .replace('export default', 'return');
    const options = new Function(...Object.keys(dependencies), script)(...Object.values(dependencies));
    return {...options, template: descriptor.template.content};
}
