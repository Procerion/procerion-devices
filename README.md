# Procerion device catalog

The devices Procerion Studio knows and how they connect: manufacturers, buses (backplanes,
fieldbuses and network protocols), and the devices – controllers, couplers and I/O modules –
with their ports, process images, descriptions, the Procerion block that drives a complex
module, and a drawing for the rack in Studio's device view.

A device hangs below another when both have a port on the same bus with roles the bus links.
A 750-400 (`wago-kbus` / `module`) fits every WAGO controller and coupler with a K-bus
(`wago-kbus` / `head`); a Modbus TCP coupler (`modbus-tcp` / `server`) hangs below a
controller that is a Modbus TCP client; an EtherCAT coupler only below an EtherCAT master.

Studio fetches a tagged version of this repository (`v3.3.2`, …), checks every file against
the SHA-256 in `catalog.toml`, and uses the catalog before its built-in table. Nothing in the
catalog is executed: the files are data, and the drawings use a subset of SVG that Studio
draws itself (see [FORMAT.md](FORMAT.md)); a drawing in millimetres is shown at real size.

## Contents

| Path | What | Licence |
|------|------|---------|
| `buses/<bus>.toml` | A bus and the roles that connect on it | MIT |
| `vendors/<vendor>/vendor.toml` | A manufacturer | MIT |
| `vendors/<vendor>/devices/<article>.toml` | One device, see [FORMAT.md](FORMAT.md) | MIT |
| `vendors/<vendor>/drawings/<article>.svg` | Our own drawing of the device | CC BY 4.0 |
| `catalog.toml` | Format, version and the SHA-256 of every file | MIT |
| `tools/build.mjs` | Draws missing drawings and writes `catalog.toml` | MIT |

Today: WAGO (I/O System 750/753 modules, the PFC200 750-8212, the 750-362 Modbus TCP coupler
and the 750-375 PROFINET coupler), Beckhoff (BK1120 with KL terminals, EK1100 with EL
terminals), Weidmüller (u-remote UR20 on Modbus TCP) and Phoenix Contact with its backplanes
but no devices yet. Buses: WAGO K-bus, Beckhoff K-bus and E-bus, Modbus TCP and RTU,
EtherCAT, PROFINET, EtherNet/IP, BACnet/IP, Ethernet.

## Only our own data

The facts come from the manufacturers' public documents (product pages, manuals) and from what
the devices themselves report (identity numbers in a scan). The text and the drawings are our
own. The catalog contains no manufacturer pictures, logos, library code, device description
files or extracts of them: nothing is generated from GSDML, ESI or EDS files. Product names
and article numbers belong to their owners and are used only to identify the devices.

What only a description file holds (a PROFINET coupler's modules, submodules and parameters;
an EtherCAT terminal's typed process data objects) comes from the file the user imports in
Studio: Device view → Module catalog → "Import GSDML file …", or "Import ESI file …" on an
EtherCAT coupler. Studio writes them as *own devices* in Documents/Procerion/Devices (or
`PROCERION_DEVICES`), in this catalog's layout, and lays them over the fetched catalog. Until
then the 750-375 is recognised but cannot be planned, and the EL terminals follow their
`[process]`.

## Changing the catalog

1. Edit or add files as described in [FORMAT.md](FORMAT.md).
2. Delete a drawing to get a new standard one, or draw your own within the SVG subset.
3. Raise `version` in `tools/version.json` and run `node tools/build.mjs`.
4. Commit, tag `v<version>` and push the tag. Studio fetches the version it is set to.
