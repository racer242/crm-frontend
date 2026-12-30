import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mapping = {
 components: '14-react-components.css',
 app: '15-legacy-app.css',
 portfolio: '16-portfolio-page.css',
 campaigns: '17-campaigns-page.css',
 dashboard: '18-dashboard-page.css',
 users: '19-users-page.css',
 userEdit: '20-user-edit-page.css',
 exports: '21-exports-page.css',
 assistant: '22-assistant-page.css',
 documents: '23-documents-page.css',
 cases: '24-cases-page.css'
};
const entries=[];
for(const [key,file] of Object.entries(mapping)){
 const css=await readFile(path.join(root,'src/styles',file),'utf8');
 entries.push(`    ${key}: ${JSON.stringify(css)}`);
}
const output = `/** GENERATED FILE. Edit src/styles/*.css and run npm run sync:styles. */\n` +
  `(function () {\n  window.MAGE_EMBEDDED_STYLES = {\n` +
  entries.join(',\n')+'\n  };\n})();\n';
await writeFile(path.join(root,'src/app/style-source.generated.js'),output,'utf8');
console.log('Synchronized '+entries.length+' CSS sources for the React runtime');
