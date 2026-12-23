from pathlib import Path
v=['module pipeline(input clk, input en, input [15:0] din, output [15:0] dout);']
for s in range(4):
 for i in range(16):
  t=f'{s}_{i}'
  a,b=[f'din[{j}]' if s==0 else f'q{s-1}_{j}' for j in (i,(i+s+1)%16)]
  q=f'q{t}' if s<3 else f'dout[{i}]'
  v.append(f'wire x{t}, d{t}, n{t}'+(f', {q}' if s<3 else '')+';')
  v.append(f'XOR2_X1 xor_{t} (.A({a}), .B({b}), .Z(x{t}));')
  v.append(f'MUX2_X1 mux_{t} (.A({q}), .B(x{t}), .S(en), .Z(d{t}));')
  v.append(f'DFF_X1 reg_{t} (.D(d{t}), .CK(clk), .Q({q}), .QN(n{t}));')
Path('pipeline.v').write_text('\n'.join(v+['endmodule','']))
