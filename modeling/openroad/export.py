"""Convert the pipeline experiment DEF 5.8 subset to offline classroom geometry."""
from pathlib import Path
import json,re,hashlib

def read(file):
    return Path(file).read_text()

def section(text,name):
    return text.split('\n'+name+' ',1)[1].split('END '+name)[0]

widths={name:round(float(w)*2000) for name,w in re.findall(
    r'^MACRO (\w+)\n(?:(?!^END ).)*?SIZE ([.\d]+) BY',read('NangateOpenCellLibrary.macro.lef'),re.M|re.S)}
def cells(stage):
    rows=section(read(stage+'.def'),'COMPONENTS')
    result={}
    for name,master,x,y,orient in re.findall(r'- (\w+) (\w+).*?PLACED \( (\d+) (\d+) \) (\w+)',rows):
        result[name]=[master,int(x),int(y),widths[master],orient]
    assert len(result)==int(rows.split()[0])
    return result

data={k:cells(k) for k in ('global','place','cts')}
all_cells=cells('filler')
assert all(all_cells[k]==v for k,v in data['cts'].items())
data['filler']={k:v for k,v in all_cells.items() if k not in data['cts']}
assert sum(v[3] for v in all_cells.values())==201*380*23
route=read('route.def')
data['pins']={k:[int(x),int(y)] for k,x,y in re.findall(r'- (\S+) \+ NET .*?PLACED \( (\d+) (\d+) \)',section(route,'PINS'),re.S)}
data['wires']={}
for key in ('SPECIALNETS','NETS'):
    for net in section(route,key).split('\n    - ')[1:]:
        name=net.split()[0]
        records=[]
        for line in net.splitlines():
            if not re.search(r'(ROUTED|NEW) metal',line):continue
            layer=int(re.search(r'metal(\d+)',line)[1])
            width=int(line.split()[line.split().index('metal'+str(layer))+1]) if key=='SPECIALNETS' else (140 if layer<=3 else 280)
            points=re.findall(r'\( ([\d*]+) ([\d*]+)(?: \d+)? \)',line)
            x,y=map(int,points[0])
            if len(points)==1:
                assert 'via' in line
                records.append([layer,x,y])
            else:
                assert len(points)==2
                u,v=points[1]
                records.append([layer,x,y,x if u=='*' else int(u),y if v=='*' else int(v),width])
        if records:data['wires'][name]=records
data['tree']={}
for net in section(read('cts.def'),'NETS').split('\n    - ')[1:]:
    if '+ USE CLOCK' in net:
        pins=re.findall(r'\( (\w+) (\w+) \)',net)
        driver=next(k for k,p in pins if p=='Z' or k=='PIN')
        data['tree'][net.split()[0]]=[driver]+[k for k,p in pins if k!=driver]
data['guides']={}
for name,lines in re.findall(r'(\S+)\n\(\n([^)]*)\)',read('routes.guide')):
    data['guides'][name]=[list(map(int,s.replace('metal','').split())) for s in lines.splitlines()]
data['fill']=[list(map(int,b)) for b in re.findall(r'metal4 RECT \( (\d+) (\d+) \) \( (\d+) (\d+) \)',section(read('dummy.def'),'FILLS'))]
assert len(data['fill'])==928 and len(data['pins'])==34
assert sum(len(v) for k,v in data['wires'].items() if k not in ('VDD','VSS'))==2405
out=Path(__file__).resolve().parents[2]/'atlas/src/pipeline.json'
out.write_text(json.dumps(data,separators=(',',':'))+'\n')
print({k:len(v) for k,v in data.items()})
for f in ('NangateOpenCellLibrary.tech.lef','NangateOpenCellLibrary.macro.lef','cells.lib','setRC.tcl','make_tracks.tcl','rcx_patterns.rules'):
    print(hashlib.sha256(Path(f).read_bytes()).hexdigest(),f)

# Preserve selected report lines, without local paths or machine details.
log=read('log').splitlines()
def matching(pattern):
    return '\n'.join(s for s in log if re.search(pattern,s))
def block(start,stop):
    a=next(i for i,s in enumerate(log) if start in s)
    b=next(i for i,s in enumerate(log) if i>=a and stop in s)
    return '\n'.join(log[a:b+1])
reports=[
    matching(r'GPL-000[2346]|GPL-001[689]'),
    matching(r'GPL-0023|NesterovSolve.*(Iter: +[123]00 |Finished)'),
    block('total displacement','delta HPWL'),
    matching(r'CTS-0010|CTS-0018|CTS-0029|CTS-0035'),
    block('Startpoint: reg_3_15','slack (MET)'),
    matching(r'DRT-0199|Total wire length =')+'\n'+'\n'.join(matching(r'Total wire length on LAYER metal[1234] =').splitlines()[-4:]),
    matching(r'DPL-0001')+'\n'+ '\n'.join(section(read('filler.def'),'COMPONENTS').splitlines()[1:6]),
    matching(r'FIN-0003|FIN-0009|FIN-0004')+'\n'+ '\n'.join(section(read('dummy.def'),'FILLS').splitlines()[1:6]),
    block('Startpoint: reg_0_5','setup skew')
]
assert all(reports) and not any('/home/' in s or '/tmp/' in s for s in reports)
out.with_name('reports.json').write_text(json.dumps(reports,indent=2)+'\n')
