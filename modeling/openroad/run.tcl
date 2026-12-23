read_lef NangateOpenCellLibrary.tech.lef
read_lef NangateOpenCellLibrary.macro.lef
read_liberty cells.lib
read_verilog pipeline.v
link_design pipeline
create_clock -period 1.0 [get_ports clk]
set_clock_uncertainty 0.05 [all_clocks]
set_input_delay 0.15 -clock clk [get_ports {din* en}]
set_output_delay 0.15 -clock clk [all_outputs]
initialize_floorplan -die_area {0 0 42 35} -core_area {1.9 1.4 40.1 33.6} -site FreePDK45_38x28_10R_NP_162NW_34O
source make_tracks.tcl
source setRC.tcl
set_routing_layers -signal metal2-metal6 -clock metal3-metal6
add_global_connection -net VDD -pin_pattern ^VDD$ -power
add_global_connection -net VSS -pin_pattern ^VSS$ -ground
global_connect
set_voltage_domain -name CORE -power VDD -ground VSS
define_pdn_grid -name grid -voltage_domains CORE
add_pdn_stripe -grid grid -layer metal1 -width 0.17 -followpins
add_pdn_stripe -grid grid -layer metal4 -width 0.48 -pitch 12.32 -offset 2.8
add_pdn_stripe -grid grid -layer metal5 -width 0.48 -pitch 12.32 -offset 2.8
add_pdn_connect -grid grid -layers {metal1 metal4}
add_pdn_connect -grid grid -layers {metal4 metal5}
pdngen
place_pins -hor_layers metal3 -ver_layers metal2
write_def floor.def
global_placement -density 0.62
write_def global.def
detailed_placement
check_placement -verbose
write_def place.def
estimate_parasitics -placement
clock_tree_synthesis -buf_list {CLKBUF_X2 CLKBUF_X3} -root_buf CLKBUF_X3 -sink_clustering_enable -sink_clustering_size 8 -sink_clustering_max_diameter 12
detailed_placement
check_placement
set_propagated_clock [all_clocks]
write_def cts.def
global_route -guide_file routes.guide -congestion_iterations 40
estimate_parasitics -global_routing
report_checks -path_delay max -digits 4
detailed_route -output_drc drc.rpt -output_guide_coverage coverage.csv
write_def route.def
filler_placement {FILLCELL_X32 FILLCELL_X16 FILLCELL_X8 FILLCELL_X4 FILLCELL_X2 FILLCELL_X1}
check_placement
write_def filler.def
extract_parasitics -ext_model_file rcx_patterns.rules
write_spef pipeline.spef
read_spef pipeline.spef
report_checks -path_delay max -from [all_registers] -to [all_registers] -digits 4 -format full_clock_expanded
report_worst_slack -max -digits 4
report_worst_slack -min -digits 4
report_clock_skew -setup -digits 4
density_fill -rules fill.json
write_def dummy.def
