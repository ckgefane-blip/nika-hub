// Embed App icon + OTSI Ltd version metadata into the Windows App exe
// BEFORE NSIS packaging. Never run this on the compiled Setup exe.
// Usage: node scripts/embed-win-metadata.mjs <app-exe> <icon.ico> [resedit-path]
import fs from 'node:fs';
const [exe, ico, reseditPath] = process.argv.slice(2);
if (!exe || !ico) { console.error('usage: embed-win-metadata.mjs <app-exe> <icon.ico> [resedit-path]'); process.exit(2); }
const resedit = await import(reseditPath || 'resedit');
const { NtExecutable, NtExecutableResource, Resource, Data } = resedit;
const data = fs.readFileSync(exe);
const exeObj = NtExecutable.from(data);
const res = NtExecutableResource.from(exeObj);
// Icon (replace all existing icon groups with ours)
const iconFile = Data.IconFile.from(fs.readFileSync(ico));
Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, iconFile.icons.map(i => i.data));
// Version info: CompanyName/ProductName = OTSI Ltd / NIKA AI HUB
const version = '1.0.0-rc.37';
let vi = Resource.VersionInfo.fromEntries(res.entries)[0];
if (!vi) { vi = Resource.VersionInfo.createEmpty(); vi.outputToResourceEntries(res.entries); }
vi.setFileVersion(1, 0, 0, 37); vi.setProductVersion(1, 0, 0, 37);
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  CompanyName: 'OTSI Ltd', ProductName: 'NIKA AI HUB',
  FileDescription: 'NIKA AI HUB - private gateway for JAEL AI',
  LegalCopyright: 'Copyright (C) OTSI Ltd',
  OriginalFilename: 'NIKA AI HUB.exe', InternalName: 'NIKA AI HUB',
  ProductVersion: version, FileVersion: version });
vi.outputToResourceEntries(res.entries);
res.outputResource(exeObj);
fs.writeFileSync(exe, Buffer.from(exeObj.generate()));
console.log('embedded icon + OTSI Ltd metadata into', exe);
