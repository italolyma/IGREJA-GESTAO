import * as ResEdit from "resedit";
import fs from "fs";
const exe = process.argv[2];
const data = fs.readFileSync(exe);
const e = ResEdit.NtExecutable.from(data, { ignoreCert: true });
const res = ResEdit.NtExecutableResource.from(e);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync("build/icon.ico"));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
if (vi) { const l = { lang: 1046, codepage: 1200 }; for (const L of vi.getAllLanguagesForStringValues()) vi.setStringValues(L, { FileDescription: "Painel da Mídia IASD", ProductName: "Painel da Mídia IASD", CompanyName: "IASD Central de Imperatriz", OriginalFilename: "PainelMidia.exe", InternalName: "PainelMidia" }); vi.outputToResourceEntries(res.entries); }
res.outputResource(e);
fs.writeFileSync(exe, Buffer.from(e.generate()));
console.log("icone ok");
