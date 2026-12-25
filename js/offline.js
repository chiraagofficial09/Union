// Local-file player generated from palm-live.js and its imports.
(function() {
	// exports/Union-Ceramic-Villa/js/palm-edge-filter.js
	const T$8 = window.Villa3D;
	function edgeFilter(renderer) {
		const view = new T$8.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		const size = new T$8.Vector2();
		const pass = new T$8.Mesh(new T$8.PlaneGeometry(2, 2), new T$8.ShaderMaterial({
			depthWrite: false,
			depthTest: false,
			toneMapped: false,
			uniforms: {
				frame: { value: null },
				stepUV: { value: new T$8.Vector2() }
			},
			vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
			fragmentShader: `
      uniform sampler2D frame;
      uniform vec2 stepUV;
      varying vec2 coord;
      float luma(vec3 v){return dot(v,vec3(.213,.715,.072));}
      void main(){
        vec3 c=texture2D(frame,coord).rgb;
        vec3 a=texture2D(frame,coord+stepUV).rgb;
        vec3 b=texture2D(frame,coord-stepUV).rgb;
        vec3 d=texture2D(frame,coord+vec2(stepUV.x,-stepUV.y)).rgb;
        vec3 e=texture2D(frame,coord+vec2(-stepUV.x,stepUV.y)).rgb;
        vec3 avg=.25*(a+b+d+e);
        float contrast=max(abs(luma(a-b)),abs(luma(d-e)));
        float weight=.48*smoothstep(.048,.29,max(contrast,abs(luma(c-avg))));
        gl_FragColor=vec4(mix(c,avg,weight),1.);
      }`
		}));
		pass.frustumCulled = false;
		let texture;
		function draw() {
			renderer.getDrawingBufferSize(size);
			if (!texture || texture.image.width !== size.x || texture.image.height !== size.y) {
				texture?.dispose();
				texture = new T$8.FramebufferTexture(size.x, size.y);
				texture.minFilter = texture.magFilter = T$8.LinearFilter;
				pass.material.uniforms.frame.value = texture;
				const width = Math.min(1.48, Math.max(.76, size.x / 2600));
				pass.material.uniforms.stepUV.value.set(width / size.x, width / size.y);
			}
			renderer.copyFramebufferToTexture(texture);
			renderer.render(pass, view);
		}
		return {
			draw,
			dispose() {
				texture?.dispose();
				pass.geometry.dispose();
				pass.material.dispose();
			}
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-finishes.js
	const { Vector4 } = window.Villa3D;
	const profiles$1 = [
		[
			/^Jute$/,
			"linen",
			.95,
			1.25,
			.65,
			.14
		],
		[
			/^(Linen|Cinnamon linen|Ocean washed linen|Cushion \| .+)$/,
			"linen",
			.46,
			.74,
			.42,
			.1
		],
		[
			/^(Boucle|Pewter velvet|Moss cotton|Fresh cotton|Ochre)$/,
			"cotton",
			.61,
			.84,
			.54,
			.13
		],
		[
			/^(Material_0|fabric Mystere Mango Velvet|bed base|mid_century_lounge_chair)$/,
			"cotton",
			.77,
			1.12,
			.56,
			.16
		],
		[
			/^(Sofa_01|modern_arm_chair_01_pillow|pillow .+|bed back|bedsheet|blanket|cloth)$/,
			"linen",
			.72,
			.87,
			.4,
			.13
		],
		[
			/^(Satin champagne|Antique brass|Dark patinated brass|Bronze anodised|Chrome)$/,
			"brushed",
			.28,
			.19,
			.14,
			.22
		],
		[
			/^(Vitreous porcelain|Bone china|Hand blown opal)$/,
			"mineral",
			.23,
			.045,
			.025,
			.047
		],
		[
			/^(Chalk lime render|Clay plaster)$/,
			"mineral",
			.31,
			.23,
			.24,
			.065
		],
		[
			/^Parchment$/,
			"mineral",
			.67,
			.18,
			.25,
			.065
		],
		[
			/^(Vein cut travertine|Sandstone|Board cast concrete)$/,
			"mineral",
			.58,
			.27,
			.32,
			.09
		],
		[
			/^(bark|Coconut palm trunk.*|Coconut palm leaf scars.*|Palm root boss.*)$/,
			"bark",
			1.05,
			1.1,
			.7,
			.14
		],
		[
			/^(Smoked oak|Quarter sawn walnut|Pale oak|Oiled teak)$/,
			"oak",
			.92,
			.19,
			.24,
			.11
		]
	];
	function project(mat, map, profile) {
		const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
		const parameters = new Vector4(...profile.slice(2));
		mat.customProgramCacheKey = () => key + "-grain";
		mat.onBeforeCompile = (shader, renderer) => {
			compile(shader, renderer);
			shader.uniforms.grainMap = { value: map };
			shader.uniforms.grainParams = { value: parameters };
			shader.vertexShader = "varying vec3 vGrainPosition;\n" + shader.vertexShader.replace("#include <project_vertex>", `
      #include <project_vertex>
      vec3 localGrain=transformed;
      #ifdef USE_INSTANCING
        localGrain=mat3(instanceMatrix)*localGrain;
      #endif
      vGrainPosition=mat3(modelMatrix)*localGrain;`);
			shader.fragmentShader = "varying vec3 vGrainPosition;\nuniform sampler2D grainMap;\n      uniform vec4 grainParams;\n    " + shader.fragmentShader.replace("#include <normal_fragment_maps>", `
      #include <normal_fragment_maps>
      ${shader.uniforms.hasTileJoints ? "if(!hasTileJoints)" : ""}{
      vec3 grainNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 wt=grainNormal*grainNormal;
      wt*=wt;
      wt/=max(dot(wt,vec3(1.)),.0001);
      vec3 gp=vGrainPosition/grainParams.x;
      vec3 aX=texture2D(grainMap,gp.zy).rgb-.5;
      vec3 aY=texture2D(grainMap,gp.xz).rgb-.5;
      vec3 aZ=texture2D(grainMap,gp.xy).rgb-.5;
      float tooth=dot(vec3(aX.b,aY.b,aZ.b),wt);
      vec3 slope=wt.x*vec3(0.,-aX.g,aX.r)+wt.y*vec3(aY.r,0.,-aY.g)+wt.z*vec3(aZ.r,-aZ.g,0.);
      normal=normalize(normal+mat3(viewMatrix)*slope*2.*grainParams.z);
      diffuseColor.rgb*=1.+tooth*grainParams.y;
      roughnessFactor=clamp(roughnessFactor-tooth*grainParams.w,.08,1.);
      }`);
		};
	}
	async function applyFinishes(scene, texture) {
		const jobs = /* @__PURE__ */ new Map();
		scene.traverse((obj) => {
			if (!obj.isMesh || jobs.has(obj.material)) return;
			const mat = obj.material;
			const profile = profiles$1.find(([pattern]) => pattern.test(mat.name));
			if (!profile) return;
			const task = texture("models/palm-live/finishes/" + profile[1] + ".webp");
			jobs.set(mat, task.then((map) => project(mat, map, profile)));
		});
		await Promise.all(jobs.values());
	}
	function tileJoints(mat, enabled) {
		const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
		const uniform = { value: enabled };
		mat.customProgramCacheKey = () => key + "-porcelain";
		mat.onBeforeCompile = (shader, renderer) => {
			compile(shader, renderer);
			shader.uniforms.hasTileJoints = uniform;
			shader.fragmentShader = "uniform bool hasTileJoints;\n" + shader.fragmentShader.replace("#include <normal_fragment_begin>", `
      if(hasTileJoints){
        vec2 cells=vec2(4.,2.);
        vec2 dist=abs(fract(vMapUv*cells+.5)-.5)/cells;
        vec2 footprint=max(fwidth(vMapUv),vec2(.00001));
        vec2 coverage=clamp((min(dist+.5*footprint,vec2(.00054))-
          max(dist-.5*footprint,vec2(-.00054)))/footprint,0.,1.);
        float joint=max(coverage.x,coverage.y);
        diffuseColor.rgb*=1.-.39*joint;
        roughnessFactor=mix(roughnessFactor,.78,joint);
      }
      #include <normal_fragment_begin>`);
		};
		return uniform;
	}
	// exports/Union-Ceramic-Villa/js/palm-picking.js
	const T$7 = window.Villa3D;
	const shell = /^(Chalk lime render|Vein cut travertine|Board cast concrete|Granite pavers|Courtyard stone|Dark basalt|Sandstone)$/;
	const pitch$1 = 2.4;
	const signOf = (axis, sign) => axis * 2 + (sign > 0 ? 1 : 0);
	const dimension = (face) => Math.floor(face / 2);
	const local = new T$7.Vector3();
	const a = new T$7.Vector3();
	const b = new T$7.Vector3();
	const c = new T$7.Vector3();
	const triangle = new T$7.Triangle(a, b, c);
	function vertex(geometry, i, out) {
		return out.fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i));
	}
	function faceAt(geometry, i) {
		vertex(geometry, i, a);
		vertex(geometry, i + 1, b);
		vertex(geometry, i + 2, c);
		triangle.getNormal(local);
		for (let k = 0; k < 3; k++) if (Math.abs(local.getComponent(k)) > .999) return signOf(k, local.getComponent(k));
		return -1;
	}
	function region(entry, seed) {
		const { mesh, planes } = entry, g = mesh.geometry;
		if (!Number.isInteger(seed) || seed < 0 || seed * 3 >= g.index.count) return;
		if (planes.has(seed)) return planes.get(seed);
		const face = faceAt(g, seed * 3);
		if (face < 0) return;
		const axis = dimension(face);
		const depth = a.getComponent(axis);
		const scale = mesh.scale.getComponent(axis);
		const boxes = [];
		for (let i = 0; i < g.index.count; i += 3) {
			if (Math.abs((vertex(g, i, a).getComponent(axis) - depth) * scale) > .0025 || faceAt(g, i) !== face) continue;
			const box = new T$7.Box3().setFromPoints([
				a,
				b,
				c
			]);
			boxes.push({
				id: i / 3,
				box
			});
		}
		const first = boxes.find((o) => o.id === seed);
		const connected = [first];
		first.used = true;
		const padding = new T$7.Vector3(.022, .022, .022).divide(mesh.scale);
		for (const tile of connected) {
			const expanded = tile.box.clone().expandByVector(padding);
			for (const other of boxes) if (!other.used && expanded.intersectsBox(other.box)) {
				other.used = true;
				connected.push(other);
			}
		}
		const indices = connected.map((o) => o.id).sort((a, b) => a - b);
		const plane = {
			face,
			indices,
			seed: indices[0]
		};
		for (const id of indices) planes.set(id, plane);
		return plane;
	}
	function patchGeometry(entry, plane) {
		const { index, attributes } = entry.mesh.geometry;
		const output = new T$7.BufferGeometry();
		const scale = 1 / (pitch$1 * entry.data.scale);
		for (const name of [
			"position",
			"normal",
			"uv",
			"uv1"
		]) {
			const source = attributes[name];
			const values = new Float32Array(plane.indices.length * 3 * source.itemSize);
			let offset = 0;
			for (const face of plane.indices) for (let k = 0; k < 3; k++) {
				const i = index.getX(face * 3 + k);
				for (let j = 0; j < source.itemSize; j++) {
					const v = source.getComponent(i, j);
					values[offset++] = name === "uv" ? (v - .5) * scale + .5 : v;
				}
			}
			output.setAttribute(name, new T$7.BufferAttribute(values, source.itemSize));
		}
		return output;
	}
	function surfacePicker(scene, entries, surfaces) {
		const targets = /* @__PURE__ */ new Map(), byMesh = /* @__PURE__ */ new Map(), ray = new T$7.Raycaster(), pointer = new T$7.Vector2();
		for (const { mesh, id, data } of entries) {
			if (!data.baked || !data.texture || !data.scale || mesh.isInstancedMesh || !mesh.geometry.index || !mesh.geometry.attributes.uv || !mesh.geometry.attributes.uv1 || data.surface === "tv") continue;
			if (!data.surface && !data.catalogue && !shell.test(data.name)) continue;
			const token = id + "-" + (mesh.userData.assembly || "base");
			const entry = {
				token,
				mesh,
				data,
				planes: /* @__PURE__ */ new Map()
			};
			targets.set(token, entry);
			byMesh.set(mesh, entry);
		}
		const objects = [];
		scene.traverse((o) => {
			if (o.isMesh && (!o.material.transparent || o.material.name === "Pool | clear water")) objects.push(o);
		});
		function pick(camera, x, y, point) {
			ray.setFromCamera(pointer.set(x, y), camera);
			const hit = ray.intersectObjects(objects, false)[0];
			if (!hit || !byMesh.has(hit.object)) return;
			point?.copy(hit.point);
			const entry = byMesh.get(hit.object);
			if (entry.data.surface) return { surface: entry.data.surface };
			if (hit.face.normal.y < -.9) return;
			const plane = region(entry, hit.faceIndex);
			if (plane) return { surface: panel(entry, plane) };
		}
		function panel(entry, plane) {
			const { mesh, token, data } = entry;
			const surface = "panel~" + token + "~" + plane.seed;
			if (!surfaces.has(surface)) {
				const horizontal = dimension(plane.face) === 1;
				const y = mesh.localToWorld(vertex(mesh.geometry, plane.seed * 3, local)).y;
				const label = horizontal ? y > .4 && y < 1.5 || y > 4 && y < 5.1 ? "Counter" : "Floor" : "Wall";
				surfaces.set(surface, {
					data: {
						...data,
						scale: 1 / pitch$1
					},
					label,
					entry,
					plane,
					version: 0
				});
			}
			return surface;
		}
		function restore(key) {
			const [kind, token, seed, extra] = key.split("~");
			const entry = targets.get(token);
			if (kind !== "panel" || extra !== void 0 || !entry || entry.data.surface) return;
			const plane = region(entry, Number(seed));
			if (plane) return panel(entry, plane);
		}
		return {
			pick,
			restore
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-kitchen.js
	const T$6 = window.Villa3D;
	const profiles = {
		table: [
			[
				.245,
				.177,
				.125
			],
			.265,
			0,
			.6
		],
		pedestals: [
			[
				.78,
				.73,
				.68
			],
			.42,
			0,
			.43
		],
		pantry: [
			[
				.304,
				.242,
				.197
			],
			.34,
			0,
			.7
		],
		drawers: [
			[
				.332,
				.261,
				.201
			],
			.33,
			0,
			.7
		],
		islandBase: [
			[
				.316,
				.251,
				.199
			],
			.34,
			0,
			.77
		],
		flutes: [
			[
				.274,
				.211,
				.156
			],
			.36,
			0,
			.58
		],
		skirts: [
			[
				.243,
				.175,
				.112
			],
			.29,
			0,
			.47
		],
		island: [
			[
				.97,
				.946,
				.915
			],
			.19,
			0,
			1.29
		],
		cupboards: [
			[
				.66,
				.586,
				.488
			],
			.32,
			.03,
			.71
		],
		fridge: [
			[
				.135,
				.135,
				.135
			],
			.31,
			.86,
			.55
		],
		handles: [
			[
				.53,
				.335,
				.158
			],
			.265,
			.93,
			.61
		],
		porcelain: [
			null,
			.185,
			0,
			.63
		],
		stoneware: [
			null,
			.49,
			0,
			.58
		],
		gold: [
			null,
			.183,
			.96,
			.56
		],
		steel: [
			null,
			.2,
			.93,
			.5
		],
		enamel: [
			null,
			.074,
			.24,
			.46
		],
		lacquer: [
			null,
			.146,
			.18,
			.54
		],
		leaves: [
			null,
			.59,
			0,
			.48
		],
		wax: [
			null,
			.65,
			0,
			.48
		],
		glass: [
			null,
			.039,
			.91,
			1.04
		],
		linen: [
			null,
			.88,
			0,
			.46
		],
		fruit: [
			null,
			.39,
			0,
			.27
		],
		weave: [
			null,
			.81,
			0,
			.45
		],
		display: [
			null,
			.42,
			0,
			.34
		]
	};
	const shade = {
		table: `
    vec2 centre=roomPos.xz+vec2(5.032,10.784);
    vec2 pair=abs(centre);
    float row=clamp(round((centre.y+.019)/1.031),-1.,1.)*1.031-.019;
    float plates=min(length(vec2(pair.x-.296,centre.y-row)),length(pair-vec2(0.,1.368)));
    float candles=length(abs(vec2(centre.x-.0215,abs(centre.y+.058)))-vec2(.0445,.597));
    float foot=min(plates-.172,min(candles-.04,length(centre)-.072));
    outgoingLight*=mix(.36,1.,smoothstep(-.013,.059,foot));
    outgoingLight*=1.-.17*exp(-16.*max(foot,0.));
  `,
		pedestals: `
    outgoingLight*=.32+.46*smoothstep(.0,.14,roomPos.y)*(1.-smoothstep(.24,.82,roomPos.y));
  `,
		chairs: `
    float under=1.-smoothstep(.44,.94,abs(roomPos.x+5.033));
    outgoingLight*=.83-.34*under*(1.-smoothstep(.39,.72,roomPos.y));
  `,
		flutes: `
    float depth=roomPos.x+7.239;
    float edge=smoothstep(-.014,.017,depth);
    outgoingLight*=.43+.53*edge;
    outgoingLight+=vec3(.142,.076,.026)*edge*exp(-8.*abs(.882-roomPos.y));
  `,
		island: `
    vec2 st=roomPos.xz;
    float bowl=length((st+vec2(7.591,10.802))*vec2(.94,1.13))-.112;
    float tap=length(st+vec2(7.553,11.744))-.034;
    float pot=length(st+vec2(7.52,12.631))-.059;
    float soap=length(st+vec2(7.57,12.01))-.039;
    float space=min(min(bowl,pot),min(tap,soap));
    outgoingLight*=.46+.54*smoothstep(-.012,.055,space);
    outgoingLight*=1.-.27*exp(-13.*max(bowl,0.));
  `,
		gold: `
    outgoingLight*=.7;
  `,
		enamel: `
    if(roomPos.x< -9.6&&roomPos.y<1.){
      float kettle=length(roomPos.xz+vec2(9.838,12.023));
      outgoingLight*=.25*smoothstep(.05,.162,kettle);
    }
  `,
		lacquer: `
    if(abs(roomPos.x+9.443)<.006&&roomPos.z < -10.3&&roomPos.z> -10.84){
      float height=mod(roomPos.y-.981+.2925,.585)-.2925;
      float band=abs(height);
      float racks=1.-smoothstep(.001,.004,abs(abs(height-.02)-.068));
      float side=abs(roomPos.z+10.581);
      float mask=(1.-smoothstep(.135,.157,band))*(1.-smoothstep(.2,.225,side));
      outgoingLight*=.25+.2*mask;
      outgoingLight+=vec3(.038,.033,.026)*mask*racks;
    }
  `
	};
	const chairs = {
		"fabric Mystere Mango Velvet": [
			[
				.265,
				.17,
				.103
			],
			.78,
			0,
			.46
		],
		metal: [
			[
				.118,
				.088,
				.057
			],
			.29,
			.88,
			.75
		],
		"wood Brown": [
			[
				.48,
				.33,
				.23
			],
			.34,
			0,
			.55
		]
	};
	function finishKitchen(mat, role) {
		const [color, roughness, metalness, gain] = role === "chairs" ? chairs[mat.name] : profiles[role];
		if (color) mat.color.setRGB(...color);
		else mat.color.setScalar(1);
		mat.roughness = roughness;
		mat.metalness = metalness;
		mat.envMapIntensity = gain;
		if (mat.normalMap && /^(drawers|pantry|islandBase|flutes|table)$/.test(role)) mat.normalScale.set(.23, -.23);
		if (role === "leaves") mat.side = T$6.DoubleSide;
		if (role === "glass") {
			mat.opacity = .105;
			mat.side = T$6.FrontSide;
		}
		if (role === "display") {
			mat.emissive.setRGB(1.05, .61, .23);
			mat.onBeforeCompile = (shader) => {
				shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;");
			};
			return;
		}
		const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
		mat.customProgramCacheKey = () => key + "-kitchen-" + role;
		mat.onBeforeCompile = (shader, renderer) => {
			compile(shader, renderer);
			const ibl = T$6.ShaderChunk.envmap_physical_pars_fragment.replace("vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,", `
        vec3 atKitchen=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 wall=mix(vec3(-10.35,0.,-14.12),vec3(.44,3.32,-7.97),step(vec3(0.),reflectVec));
        vec3 planes=abs(wall-atKitchen)/max(abs(reflectVec),vec3(.0001));
        float travel=max(0.,min(planes.x,min(planes.y,planes.z)));
        vec3 hit=atKitchen+travel*reflectVec;
        reflectVec=normalize(hit-vec3(-6.31,1.51,-11.12));
        vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec,`);
			shader.fragmentShader = shader.fragmentShader.replace("#include <envmap_physical_pars_fragment>", ibl);
			if (role === "glass") {
				shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        vec3 atGlass=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.5);
        float stem=1.-smoothstep(.887,.901,atGlass.y);
        float lip=smoothstep(1.003,1.007,atGlass.y);
        diffuseColor.a=.062+.59*rim+.39*stem+.34*lip;
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        vec3 worldRay=(vec4(reflected,0.)*viewMatrix).xyz;
        float window=smoothstep(.72,.94,-worldRay.z);
        outgoingLight=mix(outgoingLight*.76,vec3(.14,.135,.127),.48*rim+.24*stem);
        outgoingLight+=vec3(.57)*lip+vec3(.46,.53,.62)*window+rim*.18;
        #include <opaque_fragment>`);
				return;
			}
			if (role === "fruit") shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        vec3 skinPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 cell=fract(floor(skinPos*720.)*vec3(.1031,.11369,.13787));
        cell+=dot(cell,cell.yzx+19.19);
        float pores=mix(fract((cell.x+cell.y)*cell.z),.5,smoothstep(.0008,.003,length(fwidth(skinPos))));
        diffuseColor.rgb*=.723+.23*pores;
        roughnessFactor+=.21*(pores-.5);`);
			shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 roomPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      vec3 roomNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 toEye=normalize(cameraPosition-roomPos);
      vec3 ray=reflect(-toEye,roomNormal);
      vec3 bulb;
      float radius;
      if(roomPos.x < -9.19){
        bulb=vec3(-9.92,1.66,clamp(roomPos.z,-13.77,-10.9));
        radius=.093;
      }else if(roomPos.x < -6.36){
        bulb=vec3(-7.581,2.19,-11.546+.923*clamp(round((roomPos.z+11.546)/.923),-1.,1.));
        radius=.164;
      }else{
        bulb=vec3(-5.026,2.233,-10.762+.98*clamp(round((roomPos.z+10.762)/.98),-1.,1.));
        radius=.173;
      }
      vec3 delta=bulb-roomPos;
      float d2=dot(delta,delta)+.001;
      vec3 incoming=delta*inversesqrt(d2);
      float facing=max(0.,dot(roomNormal,incoming));
      float spread=radius*radius/d2+.68*pow(roughnessFactor,4.);
      float spot=exp(-max(0.,1.-dot(ray,incoming))*1.85/spread);
      vec3 lamplight=vec3(1.,.785,.545);
      vec3 spec=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
      float cone=spot*radius*radius/max(.00001,d2*spread);
      outgoingLight+=lamplight*facing*(.085*diffuseColor.rgb*(1.-metalnessFactor)/(d2+.38)+2.1*cone*spec);
      ${shade[role] || ""}
      #include <opaque_fragment>`);
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-planting.js
	function excludedTree(name) {
		return /^(?:tree_small_02|island_tree_0[23]|jacaranda_tree)(?:_(?:trunk|branches|leaves))?$/.test(name);
	}
	// exports/Union-Ceramic-Villa/js/palm-contacts.js
	const T$5 = window.Villa3D;
	function contacts(renderer, scene, mobile) {
		const normals = new T$5.WebGLRenderTarget(1, 1, {
			minFilter: T$5.NearestFilter,
			magFilter: T$5.NearestFilter,
			depthTexture: new T$5.DepthTexture(1, 1, T$5.UnsignedIntType)
		});
		const occlusion = new T$5.WebGLRenderTarget(1, 1, { depthBuffer: false });
		const surface = new T$5.MeshNormalMaterial({ side: T$5.DoubleSide });
		const nearFar = new T$5.Vector2();
		const invFocal = new T$5.Vector2();
		const screen = new T$5.Vector2();
		const active = { value: false }, view = new T$5.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		const plane = new T$5.PlaneGeometry(2, 2);
		const pass = new T$5.Mesh(plane, new T$5.ShaderMaterial({
			uniforms: {
				normalBuffer: { value: normals.texture },
				zBuffer: { value: normals.depthTexture },
				lens: { value: invFocal },
				bounds: { value: nearFar },
				pixels: { value: new T$5.Vector2() }
			},
			depthWrite: false,
			depthTest: false,
			vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
			fragmentShader: `
      varying vec2 coord;
      uniform sampler2D normalBuffer,zBuffer;
      uniform vec2 lens,bounds,pixels;
      vec3 positionAt(vec2 uv){
        float z=textureLod(zBuffer,uv,0.).x;
        float depth=bounds.x*bounds.y/mix(bounds.y,bounds.x,z);
        return vec3((2.*uv-1.)*lens,-1.)*depth;
      }
      // Only round neighbouring faces close in depth, never across a distant silhouette.
      vec3 bevel(vec2 offsetUV,vec3 p,vec3 n,float reach){
        vec2 at=coord+offsetUV;
        vec3 delta=positionAt(at)-p;
        vec3 other=textureLod(normalBuffer,at,0.).xyz*2.-1.;
        float cosine=dot(n,other);
        float corner=smoothstep(-.35,.02,cosine)*(1.-smoothstep(.64,.97,cosine));
        return (other-n)*corner*(1.-smoothstep(reach,reach*2.3,length(delta)));
      }
      void main(){
        vec3 p=positionAt(coord);
        if(p.z< -29.){gl_FragColor=vec4(1.,.5,.5,.5);return;}
        vec3 n=textureLod(normalBuffer,coord,0.).xyz*2.-1.;
        float radius=clamp(-p.z*.065,.16,.54);
        vec2 uvRadius=min(radius/(-2.*p.z*lens),pixels*75.);
        float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        vec2 axis=vec2(cos(angle),sin(angle));
        float ao=0.;
        const int COUNT=${mobile ? 6 : 8};
        for(int i=0;i<COUNT;i++){
          float f=(float(i)+.5)/float(COUNT);
          vec2 uv=coord+axis*(uvRadius*(.045+.955*f*f)+pixels*1.25);
          uv=(floor(uv/pixels)+.5)*pixels;
          vec3 d=positionAt(uv)-p;
          float len=max(.0001,length(d));
          float facing=max(0.,(dot(n,d)-.0018)/len-.055);
          ao+=facing*(1.-smoothstep(.015,radius,len));
          axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
        }
        float attenuation=1.-min(.58,ao*(2.33/float(COUNT)))*(1.-smoothstep(20.,29.,-p.z));
        float footprint=-2.*p.z*lens.x*pixels.x;
        float reach=clamp(footprint*1.55,.003,.018);
        vec2 dx=vec2(pixels.x,0.),dy=vec2(0.,pixels.y);
        vec3 bend=bevel(dx,p,n,reach)+bevel(-dx,p,n,reach)
                 +bevel(dy,p,n,reach)+bevel(-dy,p,n,reach);
        gl_FragColor=vec4(attenuation,.5+.18*bend);
      }`
		}));
		pass.frustumCulled = false;
		const linked = /* @__PURE__ */ new WeakSet();
		function attach(obj) {
			if (!obj.isMesh) return;
			const m = obj.material;
			if (m.transparent || m.alphaTest || /mirror|pinnae|leaflets|leaves|Lawn blade/.test(m.name)) return;
			obj.layers.enable(1);
			if (linked.has(m) || m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) return;
			linked.add(m);
			const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
			m.customProgramCacheKey = () => key + "-contacts";
			m.onBeforeCompile = (shader, r) => {
				compile(shader, r);
				shader.uniforms.contactMap = { value: occlusion.texture };
				shader.uniforms.screenSize = { value: screen };
				shader.uniforms.useContact = active;
				shader.fragmentShader = `uniform sampler2D contactMap;
        uniform vec2 screenSize;
        uniform bool useContact;
      ` + shader.fragmentShader.replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        if(useContact){
          vec3 bend=texture2D(contactMap,gl_FragCoord.xy/screenSize).gba-vec3(128./255.);
          normal=normalize(normal+1.65*bend);
        }
      `).replace("#include <opaque_fragment>", `
        if(useContact){
          vec2 at=gl_FragCoord.xy/screenSize;
          vec2 pixel=.88/vec2(textureSize(contactMap,0));
          float visibility=.25*(texture2D(contactMap,at+pixel).r+texture2D(contactMap,at-pixel).r
            +texture2D(contactMap,at+vec2(pixel.x,-pixel.y)).r+texture2D(contactMap,at+vec2(-pixel.x,pixel.y)).r);
          outgoingLight*=visibility;
        }
        #include <opaque_fragment>`);
			};
			m.needsUpdate = true;
		}
		scene.traverse(attach);
		function update(camera) {
			renderer.getDrawingBufferSize(screen);
			const scale = Math.min(1, (mobile ? 512 : 960) / Math.max(screen.x, screen.y));
			const w = Math.round(screen.x * scale), h = Math.round(screen.y * scale);
			normals.setSize(w, h);
			occlusion.setSize(w, h);
			nearFar.set(camera.near, camera.far);
			invFocal.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
			pass.material.uniforms.pixels.value.set(1 / w, 1 / h);
			const mask = camera.layers.mask, sky = scene.background, shadow = renderer.shadowMap.enabled;
			const target = renderer.getRenderTarget();
			try {
				scene.background = null;
				scene.overrideMaterial = surface;
				renderer.shadowMap.enabled = false;
				camera.layers.set(1);
				renderer.setRenderTarget(normals);
				renderer.render(scene, camera);
				renderer.setRenderTarget(occlusion);
				renderer.render(pass, view);
			} finally {
				scene.background = sky;
				scene.overrideMaterial = null;
				renderer.shadowMap.enabled = shadow;
				camera.layers.mask = mask;
				renderer.setRenderTarget(target);
			}
		}
		return {
			active,
			attach,
			update,
			dispose() {
				normals.dispose();
				occlusion.dispose();
				surface.dispose();
				pass.material.dispose();
				plane.dispose();
			}
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-reflections.js
	const T$4 = window.Villa3D;
	const { Reflector } = window.Villa3D;
	const planes = [
		[
			"mirror",
			0,
			10.148,
			[
				10.15,
				1.71,
				-3.36
			],
			.68
		],
		[
			"mirror",
			0,
			-10.149,
			[
				-10.15,
				5.31,
				-3.36
			],
			.68
		],
		[
			"mirror",
			0,
			10.148,
			[
				10.15,
				5.31,
				-3.36
			],
			.68
		],
		[
			"mirror",
			0,
			-7.8,
			[
				-7.81,
				5.31,
				-12.5
			],
			1.18
		],
		[
			"mirror",
			2,
			-5.804,
			[
				9.43,
				1.7,
				-5.82
			],
			.68
		],
		[
			"mirror",
			0,
			-7.642,
			[
				-7.65,
				5.16,
				-10.09
			],
			1.51
		],
		[
			"mirror",
			2,
			-2.314,
			[
				9.15,
				1.45,
				-2.29
			],
			1.49
		],
		[
			"mirror",
			2,
			-2.314,
			[
				9.15,
				5.05,
				-2.29
			],
			1.49
		],
		[
			"mirror",
			2,
			-2.314,
			[
				-9.15,
				5.05,
				-2.29
			],
			1.49
		]
	].map(([kind, axis, d, xyz, r]) => ({
		kind,
		axis,
		d,
		bounds: new T$4.Sphere(new T$4.Vector3(...xyz), r)
	}));
	const pixelHeader = `
  uniform sampler2D reflectionImage;
  uniform mat4 reflectedFromWorld;
  uniform vec4 activePlane;
  uniform float reflectionMix;
`;
	const pixelBody = `
  // Recover the pixel's world position, including assembly rig transforms.
  vec3 atWorld = cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  float planeDistance = abs(dot(activePlane,vec4(atWorld,1.0)));
  vec4 projected = reflectedFromWorld * vec4(atWorld,1.);
  vec2 coord = projected.xy / max(projected.w,.00001);
  float facing = clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
  vec3 nWorld=normalize((vec4(normal,0.)*viewMatrix).xyz);
  float alignment = abs(dot(nWorld,activePlane.xyz));
`;
	function applyReflection(kind, shader, uniforms) {
		Object.assign(shader.uniforms, uniforms);
		const surface = kind === "pool" ? `
    // Apply ripple slopes in world space to the reflection, not the pool liner.
    coord += nWorld.xz*vec2(.081,.124)*clamp(projected.w*.31,.25,1.);
    float fresnel = .0204+.9796*pow(1.-facing,5.);
    float opacityWater = .13+.87*fresnel;
    vec3 natural = texture2D(reflectionImage,clamp(coord,.002,.998)).rgb;
    outgoingLight = mix(outgoingLight,mix(vec3(.012,.18,.206),natural,
                         fresnel/opacityWater)+reflectedLight.directSpecular,reflectionMix);
    diffuseColor.a = mix(diffuseColor.a,opacityWater,reflectionMix);` : kind === "floor" ? `
    if(reflectionMix>.001 && alignment>.95 && planeDistance<.009){
      // The roughness and view angle control the footprint of the reflected
      // image. Grazing angles reveal furniture and window frames in the glaze.
      float sheen=.155+.58*pow(1.-facing,4.);
      float keep=reflectionMix*sheen*(1.-smoothstep(.21,.62,roughnessFactor));
      vec2 delta=(.0005+roughnessFactor*.009)*vec2(.7,1.45);
      vec3 glaze=texture2D(reflectionImage,coord).rgb*.28;
      glaze+=.18*(texture2D(reflectionImage,coord+delta).rgb+
        texture2D(reflectionImage,coord-delta).rgb+
        texture2D(reflectionImage,coord+vec2(delta.x,-delta.y)).rgb+
        texture2D(reflectionImage,coord-vec2(delta.x,-delta.y)).rgb);
      outgoingLight=mix(outgoingLight,glaze,keep);
    }` : kind === "mirror" ? `
    float keep=reflectionMix*(1.-smoothstep(.022,.052,planeDistance))*smoothstep(.91,.99,alignment);
    outgoingLight = mix(outgoingLight,texture2D(reflectionImage,clamp(coord,.002,.998)).rgb*.92,keep);` : `
    float keep=reflectionMix*(1.-smoothstep(.09,.19,planeDistance))*smoothstep(.93,.99,alignment);
    float fresnel=.042+.958*pow(1.-facing,5.);
    // A thin architectural pane has two air/glass interfaces.
    float reflectance = 2.*fresnel/(1.+fresnel);
    outgoingLight = mix(outgoingLight,texture2D(reflectionImage,clamp(coord,.002,.998)).rgb,keep);
    diffuseColor.a=mix(diffuseColor.a,min(.96,reflectance+.014),keep);`;
		shader.fragmentShader = pixelHeader + shader.fragmentShader.replace("#include <opaque_fragment>", pixelBody + surface + "\n#include <opaque_fragment>");
	}
	function reflections(renderer, scene, mobile) {
		const target = new Reflector(new T$4.PlaneGeometry(1, 1), {
			textureWidth: mobile ? 384 : 768,
			textureHeight: mobile ? 384 : 768,
			multisample: 0,
			clipBias: 4e-5
		});
		const reflected = target.getRenderTarget();
		const blank = new T$4.DataTexture(new Uint8Array([
			0,
			0,
			0,
			255
		]), 1, 1);
		blank.needsUpdate = true;
		const image = { value: blank }, matrix = { value: new T$4.Matrix4() }, plane = { value: new T$4.Vector4() };
		const weights = {
			floor: { value: 0 },
			mirror: { value: 0 },
			pool: { value: 0 },
			window: { value: 0 }
		};
		const objects = {
			floor: [],
			mirror: [],
			pool: [],
			window: []
		};
		const seen = /* @__PURE__ */ new WeakSet();
		function attach(o, register = true) {
			if (!o.isMesh) return;
			const mat = o.material;
			const kind = mat.userData.floorReflection ? "floor" : mat.name === "Silvered mirror" ? "mirror" : mat.name === "Pool | clear water" ? "pool" : mat.name.startsWith("Low iron") ? "window" : null;
			if (!kind) return;
			if (register) objects[kind].push(o);
			if (seen.has(mat)) return;
			seen.add(mat);
			const uniforms = {
				reflectionImage: image,
				reflectedFromWorld: matrix,
				activePlane: plane,
				reflectionMix: weights[kind]
			};
			const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
			mat.onBeforeCompile = (shader) => {
				compile(shader);
				applyReflection(kind, shader, uniforms);
			};
			mat.customProgramCacheKey = () => key + kind + "-planar" + (mat.lightMap ? "-light" : "");
			mat.needsUpdate = true;
		}
		scene.traverse(attach);
		const frustum = new T$4.Frustum(), projection = new T$4.Matrix4(), inverse = new T$4.Matrix4();
		const normal = new T$4.Vector3(), forward = new T$4.Vector3(0, 0, 1);
		const projected = new T$4.Vector3();
		const poolBox = new T$4.Box3(new T$4.Vector3(-5.99, -.13, -20.61), new T$4.Vector3(5.99, -.1, -16.76));
		const pool = {
			kind: "pool",
			axis: 1,
			d: -.116
		};
		const ground = {
			kind: "floor",
			axis: 1,
			d: 0
		}, upper = {
			kind: "floor",
			axis: 1,
			d: 3.6
		};
		const street = {
			kind: "window",
			axis: 2,
			d: -.078
		};
		const terrace = {
			kind: "window",
			axis: 2,
			d: -14.18
		};
		function choose(camera, assembled) {
			const p = camera.position;
			if (assembled) {
				let best = null, score = 1e400;
				for (const prop of planes) {
					const distance = prop.bounds.center.distanceTo(p);
					if (distance > 4.1 || !frustum.intersectsSphere(prop.bounds)) continue;
					projected.copy(prop.bounds.center).applyMatrix4(camera.matrixWorldInverse);
					if (projected.z > -.16) continue;
					projected.applyMatrix4(camera.projectionMatrix);
					const next = distance * (1 + projected.x ** 2 + projected.y ** 2);
					if (next < score) {
						best = prop;
						score = next;
					}
				}
				if (best) return best;
				if (p.z < 0 && p.z > -13.9 && Math.abs(p.x) < 10.4 && camera.rotation.x < .4) {
					if (p.y > 4.1) return upper;
					if (p.y > .4 && p.y < 3.05) return ground;
				}
				if (p.z < -7.3 && frustum.intersectsBox(poolBox)) return pool;
			}
			if (p.z > .42) return street;
			if (p.z < -6.2 && Math.abs(p.z - terrace.d) > .28) return terrace;
			return null;
		}
		function update(camera, assembled) {
			camera.updateMatrixWorld();
			frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
			const selected = choose(camera, assembled);
			for (const w of Object.values(weights)) w.value = 0;
			if (!selected) return;
			const { axis, d, kind } = selected;
			const sign = camera.position.getComponent(axis) > d ? 1 : -1;
			normal.set(0, 0, 0).setComponent(axis, sign);
			plane.value.set(normal.x, normal.y, normal.z, -d * sign);
			target.position.set(0, 0, 0).setComponent(axis, d);
			target.quaternion.setFromUnitVectors(forward, normal);
			target.updateMatrixWorld();
			image.value = blank;
			for (const o of objects[kind]) o.visible = false;
			try {
				target.onBeforeRender(renderer, scene, camera);
				matrix.value.copy(target.material.uniforms.textureMatrix.value).multiply(inverse.copy(target.matrixWorld).invert());
				image.value = reflected.texture;
				weights[kind].value = kind === "floor" ? T$4.MathUtils.smoothstep(-camera.position.z, 0, 1.1) * T$4.MathUtils.smoothstep(camera.position.z, -13.9, -12.6) * (1 - T$4.MathUtils.smoothstep(camera.rotation.x, .2, .4)) : 1;
			} finally {
				for (const o of objects[kind]) o.visible = true;
			}
		}
		async function prepare(camera) {
			const previous = renderer.getRenderTarget();
			try {
				renderer.setRenderTarget(reflected);
				await renderer.compileAsync(scene, camera);
			} finally {
				renderer.setRenderTarget(previous);
			}
		}
		function poolVisible(camera) {
			const p = camera.position;
			const terrace = p.z < -13.85;
			const glazing = p.z < -7.3 && p.x > -7.55 && p.x < 4.65;
			return (terrace || glazing) && frustum.intersectsBox(poolBox);
		}
		return {
			prepare,
			attach,
			update,
			poolVisible,
			dispose() {
				target.geometry.dispose();
				target.dispose();
				blank.dispose();
			}
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-daylight.js
	const T$3 = window.Villa3D;
	function bouncedLight(shader) {
		shader.fragmentShader = shader.fragmentShader.replace("vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;", `vec3 energy=texture2D(lightMap,vLightMapUv).rgb;
     vec3 totalDiffuse=diffuseColor.rgb*(energy*energy*8.*.67*lightMapIntensity+.006)
                       +reflectedLight.directDiffuse*.96;`).replace("vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;", "vec3 totalSpecular=reflectedLight.indirectSpecular*.50+reflectedLight.directSpecular*.74;");
	}
	function fittings(shader) {
		localFill(shader, false);
	}
	function vanityGlaze(shader) {
		localFill(shader, true);
	}
	function localFill(shader, polished) {
		shader.fragmentShader = "\n    vec3 fixture(vec3 at,vec3 light,vec3 n,vec3 flux,float size){\n      vec3 delta=light-at;\n      float d2=dot(delta,delta);\n      float lightCos=max(0.,dot(n,delta)*inversesqrt(max(d2,.001)));\n      return lightCos*flux/(d2+size*size);\n    }\n" + shader.fragmentShader.replace("#include <lights_fragment_end>", `
    #include <lights_fragment_end>
    vec3 at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    if(at.z<0.&&at.z> -14.16&&abs(at.x)<10.5&&at.y<7.){
      vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
      vec3 diffuseFill=vec3(0.);
      vec3 warm=vec3(1.,.82,.63);
      float level=at.y>3.51?3.6:0.;
      vec3 ceiling=at,halo=at;
      if(abs(at.x)>7.7&&at.z> -5.42){
        ceiling=vec3(sign(at.x)*8.95,level+3.18,-3.66);
        if(at.z> -2.28)ceiling.z=-1.49;
        halo=vec3(sign(at.x)*10.19,level+1.72,-3.36);
        diffuseFill=fixture(at,ceiling,wn,vec3(5.7,5.,4.12),.8)
             +fixture(at,halo,wn,.53*warm,.52);
      }else if(at.x>7.7&&at.z> -7.65){
        ceiling=vec3(9.14,3.07,-6.94);
        halo=vec3(9.46,1.69,-5.73);
        diffuseFill=fixture(at,ceiling,wn,5.8*warm,.76)
             +fixture(at,halo,wn,.86*warm,.46);
      }else if(at.x< -7.68&&at.z< -10.8&&level>0.){
        ceiling=vec3(-9.17,6.62,-12.11);
        halo=vec3(-7.78,5.32,at.z< -12.48?-13.03:-11.92);
        diffuseFill=fixture(at,ceiling,wn,7.4*warm,1.)
             +fixture(at,halo,wn,.64*warm,.5);
      }else if(abs(at.x)>3.1 && at.z> -5.7){
        diffuseFill=fixture(at,vec3(sign(at.x)*5.46,level+1.9,-.55),wn,vec3(4.,4.14,4.5),1.36)
             +fixture(at,vec3(sign(at.x)*6.23,level+3.13,-5.26),wn,1.9*warm,.92);
      }else if(at.x< -3.1&&at.z< -7.65&&level>0.){
        diffuseFill=fixture(at,vec3(-5.58,5.7,-13.92),wn,vec3(6.,6.2,6.6),1.25)
             +fixture(at,vec3(-3.42,6.68,-11.55),wn,2.5*warm,.88);
      }else if(at.z< -7.65&&level==0.){
        diffuseFill=fixture(at,vec3(-1.71,4.47,-13.95),wn,vec3(10.5,11.1,11.95),3.)
             +fixture(at,vec3(-7.,2.57,-13.96),wn,vec3(4.7,5.1,5.4),2.42)
             +fixture(at,vec3(-8.89,3.23,-11.62),wn,3.5*warm,.69);
      }
      ${polished ? `
      // Match the specular lobe to the two broad sources above each vanity.
      // Use a wider lobe for a finite emitter so small highlights stay stable.
      if(ceiling.y>at.y){
        vec3 view=normalize(cameraPosition-at);
        PhysicalMaterial surface=material;
        surface.roughness=max(.32,material.roughness);
        vec3 l=normalize(ceiling-at);
        vec3 h=normalize(halo-at);
        reflectedLight.directSpecular+=warm*(
          fixture(at,ceiling,wn,vec3(3.2),.8)*BRDF_GGX(l,view,wn,surface)
         +fixture(at,halo,wn,vec3(.49),.5)*BRDF_GGX(h,view,wn,surface));
        reflectedLight.indirectDiffuse*=.72;
      }` : ""}
      reflectedLight.indirectDiffuse*=vec3(.85,.76,.68);
      reflectedLight.indirectDiffuse+=material.diffuseColor*diffuseFill;
    }`);
	}
	function opalGlass(shader) {
		shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `
    #include <emissivemap_fragment>
    float facingGlass=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float pole=(vec4(normal,0.)*viewMatrix).y;
    float throughGlass=.065+.84*pow(facingGlass,1.2);
    float socketMask=1.-.88*smoothstep(.45,.995,pole);
    totalEmissiveRadiance*=throughGlass*socketMask*vec3(1.,.94,.81);
    #ifndef TONE_MAPPING
      // Retain the bright core of a diffuser in the linear reflection
      // targets. The camera-facing glass has its own exposure above.
      totalEmissiveRadiance*=6.;
    #endif`);
	}
	function leaves(shader) {
		shader.vertexShader = "varying float vGrowth;\n" + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
     vec3 wp=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
     vGrowth=.5+.24*sin(dot(wp,vec3(1.05,2.61,-.82)))+.22*cos(dot(wp,vec3(3.1,1.8,2.9)));`);
		const lighting = T$3.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?RE_Direct\(/, (match) => match.replace("RE_Direct(", `{ float backLeaf = pow(max(0.,-dot(normal,directLight.direction)),1.5);
        float rimLeaf = pow(max(0.,-dot(normalize(vViewPosition),directLight.direction)),3.);
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.06,1.24,.46)
          *directLight.color*backLeaf*(.115+.15*rimLeaf); }
        RE_Direct(`));
		shader.fragmentShader = "varying float vGrowth;\n" + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb*=mix(vec3(.68,.87,.78),vec3(1.49,1.22,.81),vGrowth);`).replace("#include <lights_fragment_begin>", lighting).replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
       reflectedLight.indirectDiffuse *= vec3(.52,.62,.47);
       reflectedLight.indirectSpecular *= .47;`);
	}
	function glazing(shader) {
		shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
    float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),4.);
    diffuseColor.a=mix(opacity,.81,grazing);
    #include <opaque_fragment>`);
	}
	function carportShade(shader) {
		shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
    vec3 paving=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    if(abs(paving.y+.016)<.005 && paving.x< -4.15 && paving.z<.1 && paving.z> -5.56){
      bool left=paving.x< -7.44;
      vec2 d=paving.xz-(left?vec2(-8.83,-2.7):vec2(-6.05,-2.64));
      float yaw=left?.055:-.035;
      d+=yaw*vec2(-d.y,d.x);
      vec2 size=left?vec2(.94,2.17):vec2(1.06,2.07);
      vec2 edge=abs(d)-size+.36;
      float body=length(max(edge,vec2(0.)))+min(0.,max(edge.x,edge.y))-.36;
      vec2 tyre=abs(vec2(d.x,d.y+(left?.17:.08)))-(left?vec2(.83,1.33):vec2(.98,1.33));
      float tyreDistance=length(tyre*vec2(.8,1.));
      float visibility=mix(.18,1.,smoothstep(-.34,.31,body));
      outgoingLight*=visibility*mix(.24,1.,smoothstep(.035,.36,tyreDistance));
    }
    #include <opaque_fragment>`);
	}
	function poolSurface(shader, clock) {
		shader.uniforms.poolTime = clock;
		const header = "uniform float poolTime;\nvarying vec2 poolSlope;\n";
		shader.vertexShader = header + shader.vertexShader.replace("#include <project_vertex>", `
    vec2 at=(modelMatrix*vec4(transformed,1.)).xz;
    float shore=smoothstep(0.,.32,min(5.98-abs(at.x),1.915-abs(at.y+18.68)));
    vec3 phase=vec3(dot(at,vec2(5.1,2.1)),dot(at,vec2(-2.6,7.2)),dot(at,vec2(-9.1,-3.8)))
               -poolTime*vec3(2.25,2.97,3.56);
    vec3 amplitude=shore*vec3(.006,.0036,.0019);
    float swell=dot(amplitude,sin(phase));
    vec3 slope=amplitude*cos(phase);
    poolSlope=vec2(dot(slope,vec3(5.1,-2.6,-9.1)),dot(slope,vec3(2.1,7.2,-3.8)));
    vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
    mvPosition.xyz+=viewMatrix[1].xyz*swell;
    gl_Position=projectionMatrix*mvPosition;`);
		shader.fragmentShader = header + shader.fragmentShader.replace("#include <normal_fragment_maps>", `
    vec2 base=vNormalMapUv;
    vec2 breeze=texture2D(normalMap,base+poolTime*vec2(-.038,.024)).xy*2.-1.;
    vec2 crossWave=texture2D(normalMap,vec2(-base.y,base.x)*1.72+poolTime*vec2(.019,-.051)).xy*2.-1.;
    vec2 ripples=(breeze*.81+vec2(crossWave.y,-crossWave.x)*.51)*normalScale;
    normal=normalize(tbn*vec3(ripples,1.)-mat3(viewMatrix)*vec3(poolSlope.x,0.,poolSlope.y));`);
		glazing(shader);
	}
	function mosaic(shader, clock) {
		bouncedLight(shader);
		shader.uniforms.poolTime = clock;
		shader.fragmentShader = "uniform float poolTime;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
    #include <color_fragment>
    vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 n=abs((vec4(normalize(vNormal),0.)*viewMatrix).xyz);
    // Project each submerged point back to the moving waterline. The tile
    // joints bend more at the bottom than they do along the rim.
    vec3 ray=cameraPosition-p;
    float depth=max(0.,-.116-p.y);
    vec2 hit=p.xz+ray.xz*clamp(depth/max(.001,ray.y),0.,1.);
    vec3 waves=cos(vec3(dot(hit,vec2(5.1,2.1)),dot(hit,vec2(-2.6,7.2)),dot(hit,vec2(-9.1,-3.8)))
                   -poolTime*vec3(2.25,2.97,3.56));
    vec2 bend=vec2(dot(waves,vec3(.031,-.009,-.017)),dot(waves,vec3(.013,.026,-.007)));
    p.xz+=bend*depth*.38;
    p.y+=dot(bend,normalize(ray).xz)*depth*.32;
    vec2 uv=(n.y>.65?p.xz:n.x>.65?p.zy:p.xy)*10.;
    vec2 d=abs(fract(uv)-.5);
    vec2 edge=smoothstep(vec2(.478)-fwidth(uv)*.53,vec2(.478)+fwidth(uv)*.53,d);
    float grout=max(edge.x,edge.y);
    float variation=fract(sin(dot(floor(uv),vec2(29.7,35.8)))*653.1);
    diffuseColor.rgb=mix(mix(vec3(.054,.31,.29),vec3(.13,.54,.61),variation),vec3(.025,.147,.151),grout);
    // Light concentrated by crossing wave fronts on the submerged tiles.
    vec2 q=p.xz*9.+p.y*vec2(3.,4.);
    q+=sin(q.yx*.69+poolTime*vec2(.8,-.71))*.92;
    float focus=sin(q.x+poolTime*1.17)+sin(q.y-poolTime*.94)+sin(dot(q,vec2(.82,.63))-.74*poolTime);
    float caustic=1.-smoothstep(.03,.39+fwidth(focus),abs(focus));
    diffuseColor.rgb*=.91+.48*caustic;`);
	}
	const finishes = {
		"Board cast concrete": "concrete035",
		"Vein cut travertine": "travertine001",
		"Smoked oak": "wood049",
		"Pale oak": "wood049",
		"Oiled teak": "wood049",
		"Quarter sawn walnut": "wood049",
		"Chalk lime render": "plaster001",
		"Tropical groundcover": "ground110",
		"Gravel and basalt": "asphalt028a",
		"Dark basalt": "concrete034",
		"Granite pavers": "concrete035",
		"Courtyard stone": "pavingstones057",
		Sandstone: "travertine001"
	};
	const wallScans = /* @__PURE__ */ new Set([
		"plaster001",
		"travertine001",
		"concrete035"
	]);
	function surfacePrint(data) {
		const scan = finishes[data.name];
		return !data.catalogue && wallScans.has(scan) ? "models/pbr/" + scan + "/color.webp" : data.texture;
	}
	const foliage = (name) => /leaves|leaflets|lawn|fern|shrub_0|flower_|calathea|shrub_sorrel|pinnae|Material_0\.00[169]$/.test(name);
	function daylight(loader, anisotropy, scans) {
		const poolTime = { value: 0 };
		const loads = /* @__PURE__ */ new Map();
		function texture(url) {
			if (!loads.has(url)) loads.set(url, loader.loadAsync(url).then((t) => {
				t.flipY = false;
				t.wrapS = t.wrapT = T$3.RepeatWrapping;
				t.anisotropy = Math.min(4, anisotropy);
				return t;
			}));
			return loads.get(url);
		}
		async function relief(data) {
			const key = finishes[data.name], tile = data.catalogue;
			if (!tile && !key) return null;
			const base = tile ? "tiles/" + tile + "/sm_" : "models/pbr/" + key + "/";
			const [normal, rough] = await Promise.all([texture(base + (tile ? "nor.webp" : key === "plaster001" ? "normal.webp" : "normal_1k.webp")), texture(base + (tile ? "rough.webp" : "orm_1k.webp"))]);
			return {
				normal,
				rough,
				depth: tile ? .17 : key === "plaster001" ? .26 : key === "wood049" ? .53 : key === "travertine001" ? .86 : .57
			};
		}
		function setMaps(mat, detail) {
			if (!detail) return;
			mat.normalMap = detail.normal;
			mat.normalScale.set(detail.depth, -detail.depth);
			mat.roughnessMap = detail.rough;
		}
		async function assign(mat, data, pane, water) {
			const detail = await relief(data);
			setMaps(mat, detail);
			if (scans[data.name]) {
				mat.normalMap = await texture("models/palm-live/relief/" + scans[data.name] + ".webp");
				const strength = foliage(data.name) ? .35 : .49;
				mat.normalScale.set(strength, -strength);
			}
			if (data.baked) mat.onBeforeCompile = bouncedLight;
			else if (!data.emission && !data.alpha && !/palm|tree|shrub|Lawn|branch|stem|street|flower/i.test(data.name)) mat.onBeforeCompile = fittings;
			if (data.name === "Hand glazed sea-green mosaic") mat.onBeforeCompile = (shader) => mosaic(shader, poolTime);
			if (data.name === "Hand blown opal") {
				mat.onBeforeCompile = opalGlass;
				mat.roughness = .23;
				mat.color.setRGB(.41, .37, .32);
				mat.emissive.multiplyScalar(.82);
			}
			if (foliage(data.name)) {
				mat.side = T$3.DoubleSide;
				mat.roughness = .61;
				mat.metalness = 0;
				mat.envMapIntensity = .44;
				mat.onBeforeCompile = leaves;
				if (data.name.startsWith("Coconut leaflets")) mat.color.setRGB(.125, .257, .034);
				if (data.name.startsWith("Understorey shrub leaves")) mat.color.setRGB(.032, .103, .016);
			}
			if (pane) mat.onBeforeCompile = glazing;
			if (water) {
				mat.normalMap = await texture("models/pbr/water/normal.webp");
				mat.normalMap.repeat.set(1.57, 2.36);
				mat.normalScale.set(.24, -.22);
				mat.onBeforeCompile = (shader) => poolSurface(shader, poolTime);
			}
			if (detail) {
				const previous = mat.onBeforeCompile;
				mat.onBeforeCompile = (shader) => {
					previous(shader);
					if (data.name === "Chalk lime render") shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", T$3.ShaderChunk.map_fragment.replace("diffuseColor *= sampledDiffuseColor;", "diffuseColor.rgb *= sampledDiffuseColor.rgb+vec3(.026,.025,.018);"));
					shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", T$3.ShaderChunk.roughnessmap_fragment.replace("roughnessFactor *= texelRoughness.g;", "roughnessFactor = clamp(roughnessFactor + (texelRoughness.g - .32) * .21, .12, .94);"));
				};
				mat.customProgramCacheKey = () => data.name === "Chalk lime render" ? "daylight-lime" : data.baked ? "daylight-baked-relief" : previous === fittings ? "daylight-fitted-relief" : "daylight-relief";
			}
			if (data.name === "Vein cut travertine" && data.zone === "house" && data.baked && !data.surface) {
				const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
				mat.onBeforeCompile = (shader) => {
					compile(shader);
					carportShade(shader);
				};
				mat.customProgramCacheKey = () => key + "-porch";
			}
			return detail;
		}
		function plant(geometry, library) {
			const scans = new Map([...library.values()].map((m) => [m.name, m]));
			geometry.traverse((obj) => {
				if (!obj.isMesh) return;
				const name = obj.material.name;
				if (name === "pinnae" || name === "bark") {
					const mat = new T$3.MeshStandardMaterial({
						name,
						vertexColors: true,
						side: T$3.DoubleSide,
						roughness: .79
					});
					if (name === "pinnae") {
						mat.roughness = .59;
						mat.envMapIntensity = .37;
						mat.onBeforeCompile = leaves;
					}
					obj.material = mat;
				} else {
					const m = scans.get(name);
					if (!m) throw Error("Missing landscape finish " + name);
					obj.material = m;
				}
				obj.receiveShadow = true;
				obj.castShadow = !/shrub|fern/.test(name);
			});
		}
		return {
			assign,
			plant,
			relief,
			setMaps,
			texture,
			poolTime
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-ceiling-layout.js
	const deck = [
		[
			-3.87,
			.34,
			.43,
			5.72,
			.49,
			3
		],
		[
			-10.15,
			-3.18,
			9.67,
			14.01,
			.54,
			5
		],
		[
			-7.3,
			-3.18,
			5.84,
			9.42,
			.39,
			3
		],
		[
			-10.1,
			-7.71,
			7.79,
			9.3,
			.22,
			2
		],
		[
			2.83,
			4.51,
			5.78,
			7.43,
			.25,
			1
		],
		[
			4.9,
			7.39,
			5.76,
			7.38,
			.26,
			2
		],
		[
			7.78,
			10.16,
			5.78,
			7.37,
			.23,
			2
		],
		[
			3.3,
			7.79,
			.43,
			4.58,
			.42,
			3
		],
		[
			8.22,
			10.15,
			2.97,
			5.35,
			.24,
			2
		]
	];
	const roof = [
		[
			-2.2,
			3.69,
			7.8,
			13.93,
			.59,
			4
		],
		[
			-3,
			.36,
			.34,
			4.46,
			.41,
			3
		],
		[
			.78,
			2.14,
			.39,
			5.52,
			.21,
			3
		],
		[
			-10.14,
			10.14,
			5.88,
			7.2,
			.21,
			0
		],
		[
			-7.32,
			-4.03,
			7.92,
			13.91,
			.43,
			4
		],
		[
			-9.56,
			-7.79,
			8.45,
			10.64,
			.23,
			2
		],
		[
			-10.15,
			-7.78,
			11.73,
			13.94,
			.3,
			2
		],
		[
			-7.79,
			-3.3,
			.43,
			4.58,
			.42,
			3
		],
		[
			3.3,
			7.79,
			.43,
			4.58,
			.42,
			3
		],
		[
			-10.15,
			-8.22,
			2.97,
			5.35,
			.24,
			2
		],
		[
			8.22,
			10.15,
			2.97,
			5.35,
			.24,
			2
		]
	];
	// exports/Union-Ceramic-Villa/js/palm-ceiling-light.js
	const T$2 = window.Villa3D;
	const nx = 176;
	const ny = 60;
	const nz = 120;
	function ceilingField(spots) {
		const values = new Float32Array(10560 * nz * 3);
		for (const [x, y, d] of spots) {
			const atrium = x > -3.04 && x < 4.58 && d > 7.63;
			const floor = y > 3.6 && !atrium ? 3.6 : 0;
			for (let j = Math.ceil(floor * 8); j < y * 8; j++) {
				const dy = y - j / 8;
				const radius = Math.min(3.3, dy * 1.06);
				for (let k = Math.max(0, Math.floor((d - radius) * 8)); k <= Math.min(119, (d + radius) * 8); k++) {
					const dz = k / 8 - d;
					for (let i = Math.max(0, Math.floor((11 + x - radius) * 8)); i <= Math.min(175, (11 + x + radius) * 8); i++) {
						const px = i / 8 - 11, dx = x - px;
						if (atrium && j < 28.8 && (px < -3.04 || px > 4.58 || k / 8 < 7.63 || k / 8 > 14.18)) continue;
						const dist2 = dx * dx + dy * dy + dz * dz;
						const spread = (dx * dx + dz * dz) / (radius * radius);
						if (spread >= 1) continue;
						const power = (atrium ? 3.4 : 1.95) * (1 - spread) ** 3 / ((dist2 + .45) * Math.sqrt(dist2));
						const offset = 3 * ((k * ny + j) * nx + i);
						values[offset] += dx * power;
						values[offset + 1] += dy * power;
						values[offset + 2] += dz * power;
					}
				}
			}
		}
		const pixels = new Uint8Array(10560 * nz * 4);
		for (let i = 0, j = 0; i < values.length; i += 3, j += 4) {
			pixels[j] = T$2.MathUtils.clamp(Math.round(128 + values[i] * 92), 0, 255);
			pixels[j + 1] = Math.min(255, Math.round(values[i + 1] * 80));
			pixels[j + 2] = T$2.MathUtils.clamp(Math.round(128 + values[i + 2] * 92), 0, 255);
			pixels[j + 3] = 255;
		}
		return pixels;
	}
	function lampAtlas(spots) {
		const values = /* @__PURE__ */ new Float32Array(168960);
		for (const [level, rooms] of [deck, roof].entries()) {
			const lamps = spots.filter(([, y]) => y > 3.6 === !!level);
			const offset = level * nx * nz;
			const distances = (/* @__PURE__ */ new Float32Array(21120)).fill(1e400);
			for (const [room, [l, r, f, b]] of rooms.entries()) {
				const local = lamps.filter(([x, , d]) => x >= l && x <= r && d >= f && d <= b);
				if (!local.length) continue;
				const pad = level === 1 && room === 0 ? .9 : .31;
				for (let k = Math.max(0, Math.floor((f - pad) * 8)); k < Math.min(nz, (b + pad) * 8); k++) for (let i = Math.max(0, Math.floor((11 + l - pad) * 8)); i < Math.min(nx, (11 + r + pad) * 8); i++) {
					const x = (i + .5) / 8 - 11, d = (k + .5) / 8;
					const gap = Math.max(l - x, x - r, f - d, d - b), cell = k * nx + i;
					if (gap >= distances[cell]) continue;
					distances[cell] = gap;
					const index = 4 * (cell + offset);
					let min = 1e400;
					for (const [px, py, pd] of local) {
						const dist = (px - x) ** 2 + (pd - d) ** 2;
						if (dist >= min) continue;
						min = dist;
						values[index] = px;
						values[index + 1] = py;
						values[index + 2] = -pd;
						values[index + 3] = level * deck.length + room + 1;
					}
				}
			}
		}
		return values;
	}
	const glazedLight = `
  vec3 eyeDir=normalize(cameraPosition-floorPoint);
  vec3 glazeRay=reflect(-eyeDir,nWorld);
  if(glazeRay.y>.18 && roughnessFactor<.38){
    bool atrium=floorPoint.x> -3.04 && floorPoint.x<4.58 && floorPoint.z< -7.63;
    float level=(floorPoint.y>3.52||atrium)?1.:0.;
    float flight=(3.17+level*3.6-floorPoint.y)/glazeRay.y;
    vec3 hit=floorPoint+glazeRay*flight;
    vec2 uvLamp=vec2(hit.x+11.,-hit.z)/vec2(22.,15.);
    if(flight>0. && all(greaterThan(uvLamp,vec2(0.))) && all(lessThan(uvLamp,vec2(1.)))){
      vec4 lens=textureLod(ceilingLamps,vec2(uvLamp.x,(uvLamp.y+level)*.5),0.);
      vec2 origin=vec2(floorPoint.x+11.,-floorPoint.z+level*15.)/vec2(22.,30.);
      if(lens.w>0. && textureLod(ceilingLamps,origin,0.).w==lens.w){
        vec3 toLens=lens.xyz-floorPoint;
        float along=dot(glazeRay,toLens);
        vec3 miss=toLens-along*glazeRay;
        float radius2=.0016+.35*pow(roughnessFactor,4.)*along*along;
        float core=radius2/(radius2+dot(miss,miss));
        float fresnel=1.+10.*pow(1.-clamp(dot(nWorld,eyeDir),0.,1.),5.);
        float beam=smoothstep(.18,.51,glazeRay.y)*(1.-smoothstep(.21,.38,roughnessFactor));
        float shine=core*core*(.039/radius2)+.27*exp(-dot(miss,miss)/(8.*radius2));
        // The recessed strip sits above the downlight fascia. Evaluate
        // its rounded inner edge on that higher plane in the same room.
        vec4 edges=coveBounds[int(lens.w)-1];
        vec2 strip=vec2(hit.x,-hit.z)+vec2(glazeRay.x,-glazeRay.z)*(.14/glazeRay.y);
        vec2 q=abs(strip-edges.xy)-edges.zw+.17;
        float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.17;
        float spread=.003+radius2;
        float cove=.052*inversesqrt(spread)*exp(-edge*edge/spread);
        outgoingLight+=(vec3(1.,.77,.51)*shine+vec3(1.,.67,.39)*cove)*beam*fresnel*spotPower;
      }
    }
  }`;
	function ceilingLighting(root) {
		const spots = [];
		root.traverse((o) => {
			if (o.userData.spots) spots.push(...o.userData.spots);
		});
		const volume = new T$2.Data3DTexture(ceilingField(spots), nx, ny, nz);
		volume.minFilter = volume.magFilter = T$2.LinearFilter;
		volume.needsUpdate = true;
		const lamps = new T$2.DataTexture(lampAtlas(spots), nx, 240, T$2.RGBAFormat, T$2.FloatType);
		lamps.needsUpdate = true;
		const coves = [...deck, ...roof].map(([l, r, f, b, width]) => new T$2.Vector4((l + r) / 2, (f + b) / 2, (r - l) / 2 - width, (b - f) / 2 - width));
		const power = { value: 1 };
		function attach(mat, finish = "") {
			const plaster = finish === "plaster";
			const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
			mat.customProgramCacheKey = () => key + "-downlights-" + finish;
			if (plaster) {
				mat.roughness = .85;
				mat.normalScale.multiplyScalar(.24);
			}
			mat.onBeforeCompile = (shader, renderer) => {
				compile(shader, renderer);
				if (plaster || finish === "slab") shader.fragmentShader = shader.fragmentShader.replace("vec3 energy=texture2D(lightMap,vLightMapUv).rgb;", `
            vec3 energy;
            if(${plaster ? "true" : "(vec4(normal,0.)*viewMatrix).y < -.95"}){
              vec2 tap=vec2(4.,4.)/vec2(textureSize(lightMap,0));
              energy=.25*(textureLod(lightMap,vLightMapUv+tap,3.).rgb
                        +textureLod(lightMap,vLightMapUv-tap,3.).rgb
                        +textureLod(lightMap,vLightMapUv+vec2(tap.x,-tap.y),3.).rgb
                        +textureLod(lightMap,vLightMapUv+vec2(-tap.x,tap.y),3.).rgb);
              diffuseColor.rgb=mix(vec3(.745,.729,.703),diffuseColor.rgb,.16)${plaster ? "*vColor.r" : ""};
            }else energy=texture2D(lightMap,vLightMapUv).rgb;`);
				if (plaster) {
					shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", "").replace("#include <emissivemap_fragment>", `
            #include <emissivemap_fragment>
            totalEmissiveRadiance+=vec3(1.,.55,.235)*11.*vColor.g*vColor.g;`);
					return;
				}
				shader.uniforms.spotField = { value: volume };
				shader.uniforms.spotPower = power;
				if (finish === "glaze") {
					shader.uniforms.ceilingLamps = { value: lamps };
					shader.uniforms.coveBounds = { value: coves };
					shader.fragmentShader = `uniform highp sampler2D ceilingLamps;
          uniform vec4 coveBounds[${coves.length}];
          ` + shader.fragmentShader;
				}
				shader.fragmentShader = "uniform highp sampler3D spotField;\nuniform float spotPower;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
        vec3 floorPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 gridPoint=(vec3(floorPoint.x+11.,floorPoint.y,-floorPoint.z)*8.+.5)/vec3(${nx}.,${ny}.,${nz}.);
        if(all(greaterThan(gridPoint,vec3(0.)))&&all(lessThan(gridPoint,vec3(1.)))){
          vec3 lightVector=(texture(spotField,gridPoint).rgb*255.-vec3(128.,0.,128.))/vec3(92.,80.,92.);
          vec3 nWorld=(vec4(normal,0.)*viewMatrix).xyz;
          float lux=max(dot(nWorld,lightVector),0.);
          outgoingLight+=diffuseColor.rgb*(1.-metalnessFactor)*vec3(1.,.765,.52)*lux*spotPower;
          ${finish === "glaze" ? glazedLight : ""}
        }
        #include <opaque_fragment>`);
			};
		}
		return {
			attach,
			assembly(t) {
				power.value = T$2.MathUtils.smoothstep(t, .69, .84);
			},
			dispose() {
				volume.dispose();
				lamps.dispose();
			}
		};
	}
	// exports/Union-Ceramic-Villa/js/palm-glaze.js
	const villaPalette = {
		floor: "endless_golden_satvario",
		wall: "endless_nivea_grey"
	};
	const glossy = .145;
	const floors = /* @__PURE__ */ new Set([
		"floor",
		"treads",
		"utility",
		"puja",
		"powder",
		"den",
		"gallery",
		"path",
		"court",
		"balcony.court",
		"pool.deck",
		"bed1",
		"bed2",
		"bed3",
		"bed4",
		"bath1",
		"bath2",
		"bath3",
		"bath4"
	]);
	const tilePrint = (id) => "tiles/" + id + "/print.webp";
	function glazedRoughness(tile) {
		return tile.finish === "Glossy" ? glossy : tile.rough;
	}
	function startingMaterial(m) {
		if (m.surface === "tv" || !m.catalogue && !m.surface) return m;
		const floor = m.surface ? floors.has(m.surface) : m.name === "Taupe | wet rooms" || m.name === "Ivory | interior porcelain";
		const catalogue = floor ? villaPalette.floor : villaPalette.wall;
		return {
			...m,
			catalogue,
			texture: tilePrint(catalogue),
			scale: 1 / 2.4,
			rough: glossy,
			color: [
				.97,
				.95,
				.91
			],
			metal: 0,
			floorReflection: floor && ![
				"treads",
				"path",
				"court",
				"balcony.court",
				"pool.deck"
			].includes(m.surface)
		};
	}
	function matchTileScale(mesh, scale) {
		const repeat = 1 / (2.4 * scale);
		if (Math.abs(repeat - 1) < 1e-5) return;
		const source = mesh.geometry.attributes.uv;
		const uv = source.clone();
		for (let i = 0; i < source.count; i++) uv.setXY(i, (source.getX(i) - .5) * repeat + .5, (source.getY(i) - .5) * repeat + .5);
		mesh.geometry.setAttribute("uv", uv);
	}
	// exports/Union-Ceramic-Villa/js/tile-ripple.js
	const rippleDuration = 1500;
	function rippleAt(t, maxRadius) {
		return {
			radius: (1 - (1 - t) ** 3) * maxRadius,
			ring: 1 - t * .6
		};
	}
	const rippleShader = `
  float rippleWeight(float distanceM,float radius){
    return 1.0-smoothstep(radius-0.06,radius,distanceM);
  }
  vec3 rippleGlow(float distanceM,float radius,float ring){
    float edge=(distanceM-radius)*7.0;
    return vec3(1.0,0.78,0.5)*exp(-edge*edge)*ring*1.6;
  }`;
	// exports/Union-Ceramic-Villa/js/palm-tile-reveal.js
	const T$1 = window.Villa3D;
	const reveal = `
  float tileCoverage=1.;
  float tileWeight=1.;
  vec3 tileGlow=vec3(0.);
  vec2 uvBefore=(previousUv*vec3(vMapUv,1.)).xy;
  if(tileChange.y>0.){
    vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float distanceM=distance(point,tileOrigin);
    tileWeight=rippleWeight(distanceM,tileChange.x);
    tileGlow=rippleGlow(distanceM,tileChange.x,tileChange.z);
    if(tileChange.y==1.){
      diffuseColor.rgb=mix(diffuse*texture2D(previousPrint,uvBefore).rgb,diffuseColor.rgb,tileWeight);
    }else{
      // A newly tiled plaster panel has the real wall behind it. Let the
      // bright edge show over both the original and the tiled side.
      float cover=tileChange.y==2.?tileWeight:1.-tileWeight;
      tileCoverage=max(cover,min(1.,tileGlow.r));
    }
  }`;
	function rippleBounds(item, camera, origin) {
		const meshes = item.patch ? [item.patch] : item.meshes;
		const bounds = new T$1.Box3();
		for (const mesh of meshes) bounds.expandByObject(mesh);
		if (!origin) {
			const ray = new T$1.Raycaster();
			ray.setFromCamera(new T$1.Vector2(0, -.42), camera);
			origin = ray.intersectObjects(meshes, false)[0]?.point;
			if (!origin) {
				const centre = bounds.getCenter(new T$1.Vector3());
				const size = bounds.getSize(new T$1.Vector3());
				if (size.y < .3 && size.length() > 6) {
					const ahead = camera.getWorldDirection(new T$1.Vector3()).multiplyScalar(2).add(camera.position);
					origin = bounds.clampPoint(ahead, centre);
				} else origin = centre;
			}
		}
		const diagonal = bounds.getSize(new T$1.Vector3()).length();
		const far = bounds.max.clone().sub(origin).max(origin.clone().sub(bounds.min)).length() + .32;
		const local = Math.min(diagonal, Math.max(3.8, 2.4 * camera.position.distanceTo(origin)), 8.25);
		const radius = diagonal > 10 ? local : diagonal;
		return {
			origin,
			radius,
			extra: Math.max(0, far - radius)
		};
	}
	function tileReveals() {
		const bindings = /* @__PURE__ */ new WeakMap(), running = /* @__PURE__ */ new Map();
		function attach(mat) {
			const uniforms = {
				tileOrigin: { value: new T$1.Vector3() },
				tileChange: { value: new T$1.Vector3() },
				previousPrint: { value: null },
				previousNormal: { value: null },
				previousRough: { value: null },
				previousUv: { value: new T$1.Matrix3() }
			};
			bindings.set(mat, uniforms);
			const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
			mat.customProgramCacheKey = () => key + "-room-ripple";
			mat.onBeforeCompile = (shader, renderer) => {
				compile(shader, renderer);
				Object.assign(shader.uniforms, uniforms);
				const normals = T$1.ShaderChunk.normal_fragment_maps.replaceAll("texture2D( normalMap, vNormalMapUv )", "(tileChange.y==1.?mix(texture2D(previousNormal,uvBefore),texture2D(normalMap,vNormalMapUv),tileWeight):texture2D(normalMap,vNormalMapUv))");
				shader.fragmentShader = rippleShader + `
        uniform vec3 tileOrigin,tileChange;
        uniform sampler2D previousPrint,previousNormal,previousRough;
        uniform mat3 previousUv;
      ` + shader.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n" + reveal).replace("vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );", `
          vec4 texelRoughness=texture2D(roughnessMap,vRoughnessMapUv);
          if(tileChange.y==1.)texelRoughness=mix(texture2D(previousRough,uvBefore),texelRoughness,tileWeight);`).replace("#include <normal_fragment_maps>", normals).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          totalEmissiveRadiance+=tileGlow;`).replace("#include <opaque_fragment>", `#include <opaque_fragment>
          gl_FragColor.a*=tileCoverage;`);
			};
		}
		function start(item, camera, picked, previous, release, removing = false) {
			const mat = item.mat, u = bindings.get(mat);
			const { origin, radius, extra } = rippleBounds(item, camera, picked);
			u.tileOrigin.value.copy(origin);
			u.tileChange.value.set(0, previous ? 1 : removing ? 3 : 2, 1);
			if (previous) {
				previous.map.updateMatrix();
				mat.map.updateMatrix();
				u.previousPrint.value = previous.map;
				u.previousNormal.value = previous.normal;
				u.previousRough.value = previous.rough;
				u.previousUv.value.copy(previous.map.matrix).multiply(new T$1.Matrix3().copy(mat.map.matrix).invert());
			} else {
				mat.blending = T$1.CustomBlending;
				mat.blendSrcAlpha = T$1.OneFactor;
				mat.blendDstAlpha = T$1.OneMinusSrcAlphaFactor;
			}
			const effect = {
				startTime: null,
				radius,
				extra
			};
			effect.end = () => {
				running.delete(item);
				u.tileChange.value.set(0, 0, 0);
				u.previousPrint.value = u.previousNormal.value = u.previousRough.value = null;
				mat.blending = T$1.NormalBlending;
				release();
			};
			running.set(item, effect);
		}
		function settle(item) {
			running.get(item)?.end();
		}
		function update(now, immediate = false) {
			for (const [item, effect] of running) {
				effect.startTime ??= now;
				const t = (now - effect.startTime) / rippleDuration;
				if (immediate || t >= 1) {
					effect.end();
					continue;
				}
				const { radius, ring } = rippleAt(t, effect.radius);
				const change = bindings.get(item.mat).tileChange.value;
				change.x = radius + effect.extra * T$1.MathUtils.smoothstep(t, .47, 1);
				change.z = ring;
			}
			return running.size > 0;
		}
		return {
			attach,
			start,
			settle,
			update
		};
	}
	// exports/Union-Ceramic-Villa/js/assets.js
	const urls = /* @__PURE__ */ new Map();
	function assetURL(path) {
		if (/^(blob:|data:)/.test(path)) return path;
		if (!/^(models|tiles)\//.test(path)) throw Error("Unexpected asset path " + path);
		if (!window.villaFiles) return "assets/" + path;
		if (!urls.has(path)) {
			const file = window.villaFiles.get(path);
			if (!file) throw Error("Missing file " + path);
			urls.set(path, URL.createObjectURL(file));
		}
		return urls.get(path);
	}
	// exports/Union-Ceramic-Villa/js/palm-live-scene.js
	const T = window.Villa3D;
	const { GLTFLoader } = window.Villa3D;
	const { MeshoptDecoder } = window.Villa3D;
	const folder = "models/palm-live/";
	const asset = (name) => folder + name;
	const rad = Math.PI / 180;
	const width = 3840;
	const height = 2400;
	async function createLive(canvas, progress) {
		const renderer = new T.WebGLRenderer({
			canvas,
			alpha: false,
			antialias: true,
			powerPreference: "high-performance"
		});
		renderer.toneMapping = T.AgXToneMapping;
		const edges = edgeFilter(renderer);
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = T.PCFShadowMap;
		renderer.shadowMap.autoUpdate = false;
		const scene = new T.Scene(), camera = new T.PerspectiveCamera(64, 1, .032, 165);
		const [meta, scans] = await Promise.all(["villa.json", "relief/index.json"].map((name) => fetch(assetURL(asset(name))).then((r) => r.json())));
		const { poses } = meta;
		const materials = meta.materials.map(startingMaterial);
		const names = [...new Set(materials.filter((m) => m.texture && !excludedTree(m.name) && !/^Material_0\.00[349]$/.test(m.name)).map(surfacePrint))];
		const manager = new T.LoadingManager();
		manager.setURLModifier(assetURL);
		const cache = /* @__PURE__ */ new Map(), loader = new T.TextureLoader(manager);
		const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
		const maps = async (path) => {
			const map = await loader.loadAsync(path);
			map.flipY = false;
			map.colorSpace = T.SRGBColorSpace;
			map.wrapS = map.wrapT = T.RepeatWrapping;
			map.anisotropy = aniso;
			return map;
		};
		const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
		const look = daylight(loader, aniso, scans);
		const details = [];
		const fetchGlb = async (name) => {
			const key = asset(name);
			if (window.villaFiles) {
				const file = window.villaFiles.get(key);
				if (!file) throw Error("Missing file " + key);
				return await file.arrayBuffer();
			}
			const url = assetURL(key);
			for (let attempt = 0; attempt < 2; attempt++) {
				try {
					const res = await fetch(url);
					if (res.ok) return await res.arrayBuffer();
					const err = Error(`Failed to load ${name} (HTTP ${res.status})`);
					if (res.status < 500 || attempt === 1) throw err;
				} catch (err) {
					if (attempt === 1 || /HTTP 4\d\d/.test(err.message)) throw err;
				}
			}
		};
		const geometry = fetchGlb("villa.glb");
		const geometry2 = fetchGlb("villa-upper.glb");
		let loaded = 0;
		let [buf1, buf2, light, sky, rooms, plants] = await Promise.all([
			geometry,
			geometry2,
			loader.loadAsync(asset("sky-light.webp")),
			loader.loadAsync("models/sky/bay_sky_equirect.webp"),
			loader.loadAsync(asset("room-light.webp")),
			gltf.loadAsync(asset("planting.glb")),
			...names.map(async (name) => {
				const texture = await maps(/^(tiles|models)\//.test(name) ? name : asset(name));
				cache.set(name, texture);
				progress(5 + 65 * (++loaded / names.length));
			})
		]);
		const model = await gltf.parseAsync(buf1, "");
		buf1 = null;
		progress(73);
		const model2 = await gltf.parseAsync(buf2, "");
		buf2 = null;
		model.scene.add(...model2.scene.children);
		progress(76);
		for (const t of [light, rooms]) {
			t.channel = 1;
			t.flipY = false;
			t.anisotropy = aniso;
		}
		sky.colorSpace = T.SRGBColorSpace;
		sky.mapping = T.EquirectangularReflectionMapping;
		scene.background = scene.environment = sky;
		scene.backgroundIntensity = 1.26;
		scene.environmentIntensity = .42;
		const mobile = matchMedia("(pointer:coarse)").matches;
		const sun = [];
		function daylightSource(color, intensity, position, target, size, radius, span, bias) {
			const light = new T.DirectionalLight(color, intensity);
			light.position.set(...position);
			light.target.position.set(...target);
			light.castShadow = true;
			light.shadow.mapSize.set(size, size);
			light.shadow.radius = radius;
			Object.assign(light.shadow.camera, {
				left: -span,
				right: span,
				top: span,
				bottom: -span,
				near: .2,
				far: 70
			});
			light.shadow.normalBias = bias;
			light.shadow.bias = -9e-5;
			scene.add(light, light.target);
			sun.push({
				light,
				intensity,
				color
			});
		}
		daylightSource(0xffe3bb, 7.24, [
			10,
			15,
			-35
		], [
			0,
			0,
			-7
		], mobile ? 1536 : 2048, 3.1, 20, .012);
		daylightSource(0xfff3df, 3.27, [
			17,
			18,
			20
		], [
			0,
			0,
			-7
		], 1024, 5.1, 21, .018);
		const dome = new T.HemisphereLight(0xddeaff, 0xcfab81, .74);
		scene.add(dome);
		const fill = new T.PointLight(0xffefd4, 4.8, 10);
		fill.position.set(-.2, 4.6, -11.9);
		scene.add(fill);
		let dusk = false;
		function shadeMaterial(mat) {
			mat.userData.daylight ??= [
				mat.lightMapIntensity,
				mat.envMapIntensity,
				mat.emissiveIntensity
			];
			const [baked, reflection, emission] = mat.userData.daylight;
			mat.lightMapIntensity = baked * (dusk ? .31 : 1);
			mat.envMapIntensity = reflection * (dusk ? .38 : 1);
			mat.emissiveIntensity = emission * (dusk ? 1.5 : 1);
		}
		function evening(on) {
			dusk = on;
			scene.backgroundIntensity = on ? .085 : 1.26;
			scene.environmentIntensity = on ? .12 : .42;
			for (const { light, intensity, color } of sun) {
				light.intensity = intensity * (on ? .095 : 1);
				light.color.setHex(on ? 9219583 : color);
			}
			dome.intensity = on ? .21 : .74;
			fill.intensity = on ? 19 : 4.8;
			const materials = /* @__PURE__ */ new Set();
			scene.traverse((obj) => {
				const mat = obj.material;
				if (!mat?.isMeshStandardMaterial || materials.has(mat)) return;
				materials.add(mat);
				shadeMaterial(mat);
			});
		}
		const surfaces = /* @__PURE__ */ new Map(), library = /* @__PURE__ */ new Map();
		const reveals = tileReveals();
		const lighting = ceilingLighting(model.scene);
		const ceilings = /* @__PURE__ */ new Map();
		const glass = [], fixtures = [], garage = [], entries = [];
		const kitchen = /* @__PURE__ */ new Map();
		model.scene.traverse((obj) => {
			if (!obj.isMesh) return;
			if (obj.userData.vehicle) {
				garage.push(obj);
				obj.castShadow = !obj.material.transparent;
				obj.receiveShadow = true;
				if (obj.material.transparent) {
					obj.material.depthWrite = false;
					obj.material.onBeforeCompile = carGlass;
				}
				return;
			}
			const id = Number(obj.material.name.substring(1));
			const data = materials[id];
			if (!data) throw Error("Missing material " + obj.material.name);
			if (data.catalogue) matchTileScale(obj, meta.materials[id].scale);
			const pane = /architectural glazing|GlassTransmission|GlassAlpha|^Crystal$/.test(data.name);
			const water = data.name === "Pool | clear water";
			const vegetation = /palm|leaves|lawn|fern|plant|shrub|flower|tree|calathea/i.test(data.name);
			obj.castShadow = !pane && !water && !data.emission;
			obj.receiveShadow = !pane;
			if (pane) glass.push(obj);
			if (water && !obj.geometry.hasAttribute("uv")) {
				obj.updateWorldMatrix(true, false);
				const positions = obj.geometry.getAttribute("position");
				const uv = new Float32Array(positions.count * 2), point = new T.Vector3();
				for (let i = 0; i < positions.count; i++) {
					point.fromBufferAttribute(positions, i).applyMatrix4(obj.matrixWorld);
					uv[2 * i] = point.x * .255;
					uv[2 * i + 1] = point.z * .255;
				}
				obj.geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
			}
			const role = obj.userData.kitchen;
			const ceiling = obj.userData.ceiling;
			const bank = ceiling ? ceilings : role ? kitchen : library;
			const key = role ? role + "-" + id : id;
			if (!bank.has(key)) {
				const mat = new T.MeshStandardMaterial({
					vertexColors: obj.geometry.hasAttribute("color"),
					name: data.name,
					roughness: data.rough,
					metalness: data.metal,
					color: new T.Color(...data.color),
					map: cache.get(surfacePrint(data)) || null,
					side: vegetation || data.alpha || data.name === "Linen" ? T.DoubleSide : T.FrontSide,
					alphaTest: data.alpha ? .42 : 0
				});
				if (data.baked) mat.lightMap = data.roomMap ? rooms : light;
				if (data.emission > 0) mat.emissive.copy(mat.color).multiplyScalar(data.emission * 1.55);
				if (data.name === "Material_0") mat.color.setRGB(1.35, 1.11, .91);
				if (/^(Material_0|fabric Mystere Mango Velvet|bed base|bed back|Sofa_01|pillow .+|blanket|bedsheet)$/.test(data.name)) {
					mat.roughness = .82;
					mat.metalness = 0;
				}
				if (data.floorReflection) mat.userData.floorReflection = true;
				if (pane) {
					mat.transparent = true;
					mat.opacity = .16;
					mat.depthWrite = false;
					mat.color.setRGB(.41, .43, .42);
					mat.metalness = .97;
					mat.roughness = .078;
					mat.envMapIntensity = 1.75;
				}
				if (water) {
					mat.color.setHex(3640978);
					mat.roughness = .095;
					mat.metalness = .49;
					mat.transparent = true;
					mat.opacity = .36;
					mat.depthWrite = false;
				}
				if (data.surface === "tv") {
					mat.color.setHex(1184791);
					mat.metalness = .17;
					mat.roughness = .14;
				}
				if (data.surface && data.surface !== "tv") surfaces.set(data.surface, {
					mat,
					data,
					original: mat.map,
					color: mat.color.clone(),
					version: 0,
					meshes: []
				});
				details.push(look.assign(mat, data, pane, water).then((detail) => {
					if (role) finishKitchen(mat, role);
					if (data.catalogue) {
						mat.roughness = data.rough;
						mat.color.setRGB(...data.color);
						mat.envMapIntensity = 2.35;
					}
					if (ceiling === "plaster") lighting.attach(mat, "plaster");
					else if (data.catalogue) lighting.attach(mat, "glaze");
					else if (data.name === "Chalk lime render" && data.zone === "upper") lighting.attach(mat, "slab");
					else if (!data.emission && !pane && !water && !vegetation && !data.alpha && data.surface !== "tv" && !["street", "pool"].includes(data.zone) && data.name !== "Silvered mirror") lighting.attach(mat);
					if (data.catalogue) {
						const joints = tileJoints(mat, true);
						if (data.surface) {
							const surface = surfaces.get(data.surface);
							surface.detail = detail;
							surface.joints = joints;
							reveals.attach(mat);
						}
					}
				}));
				bank.set(key, mat);
			}
			obj.material = bank.get(key);
			if (data.surface && data.surface !== "tv") surfaces.get(data.surface).meshes.push(obj);
			if (!ceiling) entries.push({
				mesh: obj,
				id,
				data
			});
			if (obj.userData.sculta) {
				const vanity = obj.userData.sculta.some((part) => part === "basin" || part === "spout" || part === "drain");
				fixtures.push({
					obj,
					data,
					vanity
				});
			}
		});
		await Promise.all(details);
		for (const { obj, data, vanity } of fixtures) {
			const original = obj.material;
			obj.material = original.clone();
			obj.material.onBeforeCompile = vanity ? vanityGlaze : original.onBeforeCompile;
			if (vanity && data.metal > .5) obj.material.roughness *= .8;
			if (data.name === "Hand blown opal") obj.material.onBeforeCompile = opalGlass;
		}
		look.plant(plants.scene, library);
		scene.add(model.scene, plants.scene);
		scene.traverse((obj) => {
			if (obj.material?.alphaTest > 0) obj.material.alphaToCoverage = true;
		});
		const picker = surfacePicker(scene, entries, surfaces);
		function pick(clientX, clientY) {
			const rect = canvas.getBoundingClientRect();
			const x = 2 * (clientX - rect.left) / rect.width - 1, y = 1 - 2 * (clientY - rect.top) / rect.height;
			if (Math.abs(x) <= 1 && Math.abs(y) <= 1) {
				const origin = new T.Vector3();
				const result = picker.pick(camera, x, y, origin);
				if (result) return {
					...result,
					origin
				};
			}
		}
		await applyFinishes(scene, look.texture);
		const limit = Math.min(renderer.capabilities.maxTextureSize, renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
		function resize() {
			const w = canvas.clientWidth, h = canvas.clientHeight;
			if (!w || !h) return;
			const dpr = Math.min(devicePixelRatio || 1, 1.5);
			const ratio = Math.min(dpr, width / w, (w > h ? height : width) / h, limit / Math.max(w, h), Math.sqrt(9216e3 / (w * h)));
			renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
			camera.aspect = w / h;
		}
		resize();
		function draw([x, y, z, bearing, elevation, focal], pan, tilt, now = performance.now()) {
			camera.position.set(x, z, -y);
			camera.rotation.set(T.MathUtils.clamp(elevation * rad + tilt, -1.48, 1.48), -bearing * rad + pan, 0, "YXZ");
			camera.fov = 2 * Math.atan(.5 / (Math.min(1.67, Math.max(.94, camera.aspect)) * focal)) / rad;
			camera.updateProjectionMatrix();
			renderer.toneMappingExposure = (dusk ? .77 : 1) * (1.14 + .18 * T.MathUtils.smoothstep(y, -4, 2));
			look.poolTime.value = now * .001;
			contact.active.value = false;
			planar.update(camera, true);
			contact.update(camera);
			contact.active.value = true;
			renderer.render(scene, camera);
			return planar.poolVisible(camera);
		}
		function ripple(now) {
			look.poolTime.value = now * .001;
			renderer.render(scene, camera);
		}
		progress(80);
		renderer.shadowMap.needsUpdate = true;
		const probes = [];
		function probe(x, y, z, size = 128) {
			const cube = new T.WebGLCubeRenderTarget(size, { type: renderer.extensions.has("EXT_color_buffer_float") ? T.HalfFloatType : T.UnsignedByteType });
			const viewer = new T.CubeCamera(.06, 110, cube);
			viewer.position.set(x, y, z);
			viewer.update(renderer, scene);
			probes.push(cube);
			return cube.texture;
		}
		for (const pane of glass) pane.visible = false;
		const outside = probe(-1, 2.9, 1.5, 128);
		const pool = probe(0, .38, -18.75, 128);
		const inside = probe(-1, 1.6, -9.5, 128);
		const upstairs = probe(-6.25, 5.2, -9.2, 128);
		const dining = probe(-6.31, 1.51, -11.12, 64);
		const mirrors = /* @__PURE__ */ new Map();
		for (const [zone, room] of Object.entries({
			primary: "bath2",
			guest: "bath1",
			suites: "bath3",
			house: "powder"
		})) {
			const [x, y, z] = poses[meta.chapters.find((c) => c.id === room).frame];
			mirrors.set(zone, probe(x, z, -y, 64));
		}
		for (const pane of glass) pane.visible = true;
		for (const mat of kitchen.values()) mat.envMap = dining;
		for (const obj of garage) obj.visible = false;
		const carport = probe(-7.42, 1.14, -1.32, 64);
		for (const obj of garage) {
			obj.visible = true;
			obj.material.envMap = carport;
			obj.material.envMapIntensity = obj.material.transparent ? 1.8 : 1.18;
		}
		for (const [id, mat] of library) {
			const m = materials[id];
			if (m.name === "Silvered mirror") {
				mat.envMap = mirrors.get(m.zone);
				mat.envMapIntensity = .83;
			}
			if (mat.transparent || m.surface || m.catalogue) {
				mat.envMap = [
					"primary",
					"suites",
					"upper"
				].includes(m.zone) ? upstairs : inside;
				if (/^(bath\d|powder)(\.|$)/.test(m.surface)) mat.envMap = mirrors.get(m.zone);
				if (m.surface === "kitchen.splash" || m.surface === "island.top") mat.envMap = dining;
				if (["court", "balcony.court"].includes(m.surface) || glass.some((o) => o.material === mat)) mat.envMap = outside;
				if (m.surface === "pool.deck" || m.name === "Pool | clear water") mat.envMap = pool;
			}
			if (m.surface === "tv" || m.surface === "floor") {
				mat.envMap = inside;
				mat.envMapIntensity = m.surface === "floor" ? 1.16 : .8;
			}
			if (m.surface === "path" || m.surface === "monolith") mat.envMap = outside;
		}
		for (const { obj, data, vanity } of fixtures) {
			obj.material.envMap = vanity ? mirrors.get(data.zone) : inside;
			obj.material.envMapIntensity = vanity ? .7 : .68;
		}
		const planar = reflections(renderer, scene, mobile);
		const contact = contacts(renderer, scene, mobile);
		await planar.prepare(camera);
		await renderer.compileAsync(scene, camera);
		progress(95);
		function removePatch(item) {
			if (!item.patch) return;
			item.patch.removeFromParent();
			item.patch.geometry.dispose();
			for (const map of [
				item.mat.map,
				item.mat.normalMap,
				item.mat.roughnessMap
			]) map?.dispose();
			item.mat.dispose();
			item.patch = item.mat = item.override = null;
		}
		async function addPatch(item, tile, serial) {
			const parent = item.entry.mesh, source = parent.material;
			const mat = new T.MeshStandardMaterial({
				name: "Surface finish",
				lightMap: source.lightMap,
				envMap: source.envMap || inside,
				envMapIntensity: 2.35,
				polygonOffset: true,
				polygonOffsetFactor: -1,
				polygonOffsetUnits: -2
			});
			await look.assign(mat, {
				name: mat.name,
				baked: true,
				catalogue: tile.id
			}, false, false);
			if (dusk) shadeMaterial(mat);
			lighting.attach(mat, "glaze");
			if (serial !== item.version) {
				mat.dispose();
				return false;
			}
			const geometry = patchGeometry(item.entry, item.plane);
			const patch = new T.Mesh(geometry, mat);
			patch.receiveShadow = true;
			patch.renderOrder = 1;
			item.mat = mat;
			item.color = new T.Color();
			item.joints = tileJoints(mat, true);
			reveals.attach(mat);
			item.patch = patch;
			mat.userData.floorReflection = source.userData.floorReflection;
			planar.attach(patch, false);
			contact.attach(patch);
			parent.add(patch);
			return true;
		}
		function print(id) {
			const original = cache.get(tilePrint(id));
			if (original) return original.clone();
			for (const item of surfaces.values()) if (item.mat?.map?.name === id) return item.mat.map.clone();
			return maps(tilePrint(id));
		}
		async function finish(key, tile, rotate, animation = null) {
			const item = surfaces.get(key);
			if (!item) throw Error("Surface missing " + key);
			const serial = ++item.version;
			reveals.settle(item);
			if (!tile && item.entry) {
				if (animation && item.patch) reveals.start(item, camera, animation.origin, null, () => removePatch(item), true);
				else removePatch(item);
				return true;
			}
			let next = item.original, detail = item.detail;
			if (tile) {
				const [color, scan] = await Promise.all([print(tile.id), look.relief({ catalogue: tile.id })]);
				next = color;
				if (serial === item.version && item.entry && !item.mat) await addPatch(item, tile, serial);
				if (serial !== item.version) {
					next.dispose();
					return false;
				}
				next.name = tile.id;
				next.repeat.setScalar(1 / (tile.span * item.data.scale));
				next.rotation = rotate ? Math.PI / 2 : 0;
				next.center.set(.5, .5);
				detail = {
					...scan,
					normal: scan.normal.clone(),
					rough: scan.rough.clone()
				};
				for (const map of [detail.normal, detail.rough]) {
					map.repeat.copy(next.repeat);
					map.center.copy(next.center);
					map.rotation = next.rotation;
				}
			}
			const old = item.mat.map, override = item.override;
			const previous = old && {
				map: old,
				normal: item.mat.normalMap,
				rough: item.mat.roughnessMap
			};
			item.override = tile ? detail : null;
			const hadDetail = !!item.mat.normalMap;
			if (!detail) {
				item.mat.normalMap = null;
				item.mat.roughnessMap = null;
			} else look.setMaps(item.mat, detail);
			if (hadDetail !== !!detail) item.mat.needsUpdate = true;
			item.joints.value = !!(tile || item.data.catalogue);
			item.mat.map = next;
			item.mat.color.copy(item.color);
			if (tile) item.mat.color.setRGB(.97, .95, .91);
			item.mat.roughness = tile ? glazedRoughness(tile) : item.data.rough;
			const release = () => {
				if (old && old !== item.original) old.dispose();
				if (override) {
					override.normal.dispose();
					override.rough.dispose();
				}
			};
			if (animation) reveals.start(item, camera, animation.origin, previous, release);
			else release();
			return true;
		}
		const revert = [];
		function originals(on) {
			if (!on) {
				for (const undo of revert.splice(0)) undo();
				return;
			}
			if (revert.length) return;
			reveals.update(0, true);
			for (const item of surfaces.values()) if (item.patch) {
				const patch = item.patch;
				patch.visible = false;
				revert.push(() => patch.visible = true);
			} else if (item.override) {
				const { mat, detail } = item;
				const { map, normalMap, roughnessMap, roughness } = mat;
				const scale = mat.normalScale.clone(), color = mat.color.clone();
				mat.map = item.original;
				mat.normalMap = mat.roughnessMap = null;
				look.setMaps(mat, detail);
				mat.color.copy(item.color);
				mat.roughness = item.data.rough;
				const changed = !!normalMap !== !!mat.normalMap;
				if (changed) mat.needsUpdate = true;
				revert.push(() => {
					Object.assign(mat, {
						map,
						normalMap,
						roughnessMap,
						roughness
					});
					mat.normalScale.copy(scale);
					mat.color.copy(color);
					if (changed) mat.needsUpdate = true;
				});
			}
		}
		function dispose() {
			reveals.update(0, true);
			lighting.dispose();
			planar.dispose();
			contact.dispose();
			edges.dispose();
			for (const probe of probes) probe.dispose();
			renderer.dispose();
			renderer.forceContextLoss();
		}
		return {
			draw,
			ripple,
			resize,
			pick,
			restore: picker.restore,
			finish,
			evening,
			originals,
			updateReveals: reveals.update,
			dispose,
			surfaces,
			poses,
			chapters: meta.chapters
		};
	}
	function carGlass(shader) {
		shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
    float angle=clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
    float reflectance=.043+.957*pow(1.-angle,5.);
    diffuseColor.a=mix(opacity,.97,reflectance);
    #include <opaque_fragment>`);
	}
	// exports/Union-Ceramic-Villa/js/palm-live-route.js
	const rooms = {
		avenue: [
			"Entrance garden",
			"path",
			"monolith"
		],
		threshold: ["Entrance hall", "floor"],
		salon: [
			"Living room",
			"floor",
			"feature"
		],
		table: [
			"Dining room",
			"floor",
			"island.top"
		],
		breakfast: [
			"Kitchen",
			"floor",
			"island.top",
			"kitchen.splash"
		],
		utility: [
			"Utility room",
			"utility",
			"utility.wall"
		],
		poolside: ["Pool terrace", "pool.deck"],
		court: ["Courtyard", "court"],
		powder: [
			"Powder room",
			"powder",
			"powder.wall",
			"powder.top"
		],
		passage: ["Garden passage", "floor"],
		puja: [
			"Pooja room",
			"puja",
			"puja.back"
		],
		guest: [
			"Guest suite",
			"bed1",
			"bed1.wall"
		],
		bath1: [
			"Guest bath",
			"bath1",
			"bath1.wall",
			"bath1.vanity"
		],
		stairs: [
			"Staircase",
			"treads",
			"stair.wall"
		],
		gallery: ["Upper gallery", "gallery"],
		family: [
			"Family lounge",
			"den",
			"den.wall"
		],
		twins: ["Twin bedroom", "bed3"],
		bath3: [
			"Twin bath",
			"bath3",
			"bath3.wall",
			"bath3.vanity"
		],
		primary: [
			"Primary suite",
			"bed2",
			"bed2.wall"
		],
		bath2: [
			"Primary bathroom",
			"bath2",
			"bath2.wall",
			"bath2.vanity"
		],
		jade: [
			"Jade suite",
			"bed4",
			"bed4.wall"
		],
		bath4: [
			"Jade bath",
			"bath4",
			"bath4.wall",
			"bath4.vanity"
		],
		veranda: ["Balcony", "balcony.court"]
	};
	const highlights = [
		"avenue",
		"salon",
		"breakfast",
		"poolside",
		"puja",
		"stairs",
		"primary",
		"bath2",
		"veranda"
	];
	function mix(a, b, t) {
		return a.map((v, j) => v + (b[j] - v) * t);
	}
	function aligned(p, last) {
		const point = p.slice();
		point[3] += 360 * Math.round((last[3] - p[3]) / 360);
		return point;
	}
	function smooth(points) {
		function kernel(radius, sigma) {
			const weights = Array.from({ length: 2 * radius + 1 }, (_, i) => Math.exp(-.5 * ((i - radius) / sigma) ** 2));
			const sum = weights.reduce((a, b) => a + b);
			return weights.map((w) => w / sum);
		}
		const position = kernel(6, 2.8), look = kernel(13, 5.2);
		const extended = [
			...points.slice(1, 14).reverse().map((p) => mix(p, points[0], 2)),
			...points,
			...points.slice(-14, -1).reverse().map((p) => mix(p, points.at(-1), 2))
		];
		return points.map((p, i) => {
			if (i === 0 || i === points.length - 1) return p;
			const result = [
				0,
				0,
				0,
				0,
				0,
				0
			];
			for (let k = -13; k <= 13; k++) {
				const source = extended[i + 13 + k];
				for (let j = 0; j < 3; j++) {
					result[j] += source[j] * (position[k + 6] || 0);
					result[j + 3] += source[j + 3] * look[k + 13];
				}
			}
			return result;
		});
	}
	function buildRoute({ poses, chapters }, full) {
		const path = [], frames = /* @__PURE__ */ new Map();
		const overrides = /* @__PURE__ */ new Map();
		function compose(keys) {
			for (let k = 1; k < keys.length; k++) {
				const [from, ...a] = keys[k - 1], [to, ...b] = keys[k];
				const start = a.length ? a : poses[from], end = aligned(b.length ? b : poses[to], start);
				for (let i = from; i <= to; i++) overrides.set(i, mix(start, end, (i - from) / (to - from)));
			}
		}
		compose([
			[719],
			[
				731,
				5.27,
				6.19,
				1.402,
				55,
				-1,
				.365
			],
			[
				744,
				5.92,
				5.83,
				1.37,
				10,
				0,
				.295
			],
			[
				752,
				6.12,
				5.71,
				1.36,
				1,
				0,
				.273
			],
			[
				758,
				6.133,
				5.72,
				1.36,
				0,
				0,
				.274
			],
			[
				764,
				6.115,
				5.745,
				1.36,
				-1,
				0,
				.278
			],
			[
				776,
				5.52,
				6.18,
				1.411,
				-52,
				-1,
				.355
			],
			[787]
		]);
		compose([
			[1677],
			[
				1706,
				-7.45,
				8.71,
				5.04,
				-63,
				-3,
				.423
			],
			[
				1719,
				-8.51,
				8.96,
				5.07,
				-35,
				-3,
				.41
			],
			[
				1732,
				-8.83,
				10.03,
				5.06,
				1,
				-5,
				.407
			],
			[
				1745,
				-9.07,
				11.045,
				5.035,
				14,
				-9,
				.36
			],
			[
				1753,
				-9.115,
				11.12,
				5.03,
				16,
				-10,
				.35
			],
			[
				1762,
				-9.115,
				11.16,
				5.03,
				17,
				-10,
				.35
			],
			[
				1780,
				-8.89,
				10.59,
				5.06,
				10,
				-6,
				.391
			],
			[
				1801,
				-8.78,
				9.48,
				5.07,
				28,
				-4,
				.42
			],
			[
				1820,
				-8.47,
				8.95,
				5.06,
				72,
				-4,
				.424
			],
			[
				1834,
				-7.36,
				8.74,
				5.06,
				88,
				-5,
				.44
			],
			[
				1854,
				-5.39,
				8.59,
				5.08,
				104,
				-5,
				.44
			],
			[
				1872,
				-4.43,
				8.29,
				5.08,
				151,
				-4,
				.44
			],
			[
				1884,
				-4.4,
				7.43,
				5.08,
				148,
				-5,
				.44
			],
			[1903]
		]);
		function span(start, end) {
			for (let i = start; i <= end; i++) {
				frames.set(i, path.length);
				path.push(aligned(overrides.get(i) || poses[i], path.at(-1) || poses[i]));
			}
		}
		function glide(steps, point) {
			const a = path.at(-1), b = aligned(typeof point === "number" ? poses[point] : point, a);
			for (let i = 1; i <= steps; i++) path.push(mix(a, b, i / steps));
		}
		if (full) {
			span(0, poses.length - 1);
			const turn = [
				[248, -56],
				[260, -135],
				[273, -171],
				[282, -173],
				[295, -124],
				[302, -154],
				[309, -168],
				[319, -116],
				[332, -43],
				[346, 17]
			];
			for (let k = 1; k < turn.length; k++) {
				const [i, a] = turn[k - 1], [end, b] = turn[k];
				for (let n = i; n <= end; n++) path[n][3] = a + (b - a) * (n - i) / (end - i);
			}
		} else {
			span(0, 238);
			glide(14, 346);
			span(347, 496);
			glide(12, [
				-.28,
				7.46,
				1.52,
				98,
				0,
				.44
			]);
			glide(16, [
				2.16,
				6.79,
				1.49,
				96,
				-1,
				.425
			]);
			glide(13, 717);
			span(718, 783);
			glide(11, [
				3.6,
				6.56,
				1.49,
				-84,
				-3,
				.43
			]);
			glide(9, 1050);
			span(1051, 1208);
			glide(16, [
				-.495,
				6.85,
				5.103,
				-56,
				-10,
				.44
			]);
			glide(18, [
				-3.2,
				6.67,
				5.1,
				-59,
				-5,
				.44
			]);
			glide(19, 1634);
			span(1635, 1919);
			glide(22, [
				1.962,
				6.719,
				5.121,
				81,
				-3,
				.45
			]);
			glide(15, 2199);
			span(2200, poses.length - 1);
		}
		const samples = smooth(path);
		const reveals = [frames.get(758), frames.get(1753)];
		const cost = samples.slice(1).map((p, i) => {
			const d = p.map((x, j) => x - samples[i][j]);
			const reveal = Math.max(0, 1 - Math.min(...reveals.map((at) => Math.abs(i + .5 - at))) / 14);
			return Math.hypot(.56 + 1.5 * reveal ** 2, d[0] / .155, d[1] / .155, d[2] / .12, d[3] / 2.65, d[4] / 2, d[5] / .012);
		});
		const times = [0];
		for (let i = 0; i < cost.length; i++) {
			const local = cost.slice(Math.max(i - 4, 0), i + 5);
			times.push(times[i] + local.reduce((a, b) => a + b) / local.length);
		}
		const duration = full ? 98 : 46;
		const factor = duration / times.at(-1);
		times.forEach((v, i) => times[i] = v * factor);
		times[times.length - 1] = duration;
		const timeAt = (frame) => times[frames.get(frame)];
		const stops = chapters.filter((c) => full || highlights.includes(c.id)).map(({ frame, id }) => ({
			time: id === "veranda" ? duration : timeAt(frame),
			id,
			title: rooms[id][0]
		}));
		for (const [i, stop] of stops.entries()) {
			stop.start = i ? (stops[i - 1].time + stop.time) / 2 : 0;
			if (!full && stop.id === "salon") stop.start = timeAt(106);
		}
		const tangent = samples.map((p, i) => {
			const a = Math.max(0, i - 1), b = Math.min(i + 1, samples.length - 1);
			return p.map((_, j) => (samples[b][j] - samples[a][j]) / (times[b] - times[a]));
		});
		function at(time) {
			if (time <= 0) return samples[0].slice();
			if (time >= duration) return samples.at(-1).slice();
			let lo = 0, hi = times.length - 1;
			while (hi - lo > 1) {
				const mid = lo + hi >> 1;
				if (times[mid] <= time) lo = mid;
				else hi = mid;
			}
			const dt = times[hi] - times[lo], u = (time - times[lo]) / dt, s = u * u * (3 - 2 * u);
			return samples[lo].map((x, j) => x + (samples[hi][j] - x) * s + dt * u * (1 - u) * ((1 - u) * tangent[lo][j] - u * tangent[hi][j]));
		}
		return {
			full,
			stops,
			duration,
			timeAt,
			at
		};
	}
	function sharedFrames(short, full, count) {
		const joins = [];
		for (let frame = 0; frame < count; frame++) {
			const time = short.timeAt(frame);
			if (time === void 0) continue;
			const a = short.at(time), b = full.at(full.timeAt(frame));
			if (a.every((v, i) => {
				const d = v - b[i];
				return Math.abs(i === 3 ? d - 360 * Math.round(d / 360) : d) < 1e-6;
			})) joins.push(frame);
		}
		return joins;
	}
	// exports/Union-Ceramic-Villa/js/collection.js
	const COLLECTION = [
		{
			id: "agate_gray",
			name: "Agate Gray",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "berlin_beige",
			name: "Berlin Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "berlin_dove",
			name: "Berlin Dove",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "berlin_pearl",
			name: "Berlin Pearl",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "bristal_beige",
			name: "Bristal Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "bristal_bianco",
			name: "Bristal Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "bristal_crema",
			name: "Bristal Crema",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "carens_beige",
			name: "Carens Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "carens_bianco",
			name: "Carens Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "carens_gris",
			name: "Carens Gris",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "carens_thunder",
			name: "Carens Thunder",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "celebration_gold",
			name: "Celebration Gold",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "celebration_silver",
			name: "Celebration Silver",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "eden_crema",
			name: "Eden Crema",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "eden_pearl",
			name: "Eden Pearl",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "empradore_beige",
			name: "Empradore Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_golden_satvario",
			name: "Endless Golden Satvario",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 6
		},
		{
			id: "endless_nivea_crema",
			name: "Endless Nivea Crema",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_nivea_grey",
			name: "Endless Nivea Grey",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_paris_bianco",
			name: "Endless Paris Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_paris_bianco_decor",
			name: "Endless Paris Bianco Décor",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 1
		},
		{
			id: "endless_paris_mashroom",
			name: "Endless Paris Mashroom",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_passion_bisque",
			name: "Endless Passion Bisque",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 3
		},
		{
			id: "endless_satwario_azul",
			name: "Endless Satwario Azul",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_satwario_wind",
			name: "Endless Satwario Wind",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "endless_topaz_brown",
			name: "Endless Topaz Brown",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 3
		},
		{
			id: "everest_white",
			name: "Everest White",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "fame_crema",
			name: "Fame Crema",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "fame_gold",
			name: "Fame Gold",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "fame_silver",
			name: "Fame Silver",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "hines_brown",
			name: "Hines Brown",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "hinesh_beige",
			name: "Hinesh Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "katni_natural",
			name: "Katni Natural",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "lawasa_choko",
			name: "Lawasa Choko",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		},
		{
			id: "machio_grey",
			name: "Machio Grey",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "machio_natural",
			name: "Machio Natural",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "makarana_white",
			name: "Makarana White",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "moscato_bianco",
			name: "Moscato Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "neomi_bianco",
			name: "Neomi Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "neomi_grey",
			name: "Neomi Grey",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "neomi_taupe",
			name: "Neomi Taupe",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "onyx_cerma",
			name: "Onyx Cerma",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Onyx",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		},
		{
			id: "onyx_white",
			name: "Onyx White",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Onyx",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		},
		{
			id: "oracle_white",
			name: "Oracle White",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "queen_grey",
			name: "Queen Grey",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "renno_beige",
			name: "Renno Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "renno_pearl",
			name: "Renno Pearl",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "sahara_white",
			name: "Sahara White",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "salsa_bianco",
			name: "Salsa Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "salsa_multy",
			name: "Salsa Multy",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "seol_grey",
			name: "Seol Grey",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		},
		{
			id: "silver_roots_blunt_silver",
			name: "Silver Roots-Blunt Silver",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "sola_gris",
			name: "Sola Gris",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "sola_pearl",
			name: "Sola Pearl",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "statuario_ice",
			name: "Statuario Ice",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		},
		{
			id: "statuario_red",
			name: "Statuario Red",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Marble",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 3
		},
		{
			id: "stosa_pearl",
			name: "Stosa Pearl",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "tiger_onix",
			name: "Tiger Onix",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Onyx",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "topaz_beige",
			name: "Topaz Beige",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 3
		},
		{
			id: "topaz_crema",
			name: "Topaz Crema",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 3
		},
		{
			id: "ukrain_avario",
			name: "Ukrain Avario",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "ukrain_bianco",
			name: "Ukrain Bianco",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "ukrain_black",
			name: "Ukrain Black",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "ukrain_taupe",
			name: "Ukrain Taupe",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Stone",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 4
		},
		{
			id: "wild_onyx",
			name: "Wild Onyx",
			size: "60 × 120 cm",
			finish: "Glossy",
			look: "Onyx",
			span: 2.4,
			rough: .35,
			use: ["floor", "wall"],
			faces: 8
		}
	];
	// exports/Union-Ceramic-Villa/js/camera-motion.js
	function dolly(t, ramp = .24) {
		const s = Math.max(0, Math.min(1, t));
		const edge = Math.min(s, 1 - s);
		const u = edge / ramp;
		const distance = edge < ramp ? ramp * u * u * u * (1 - u * .5) : edge - ramp * .5;
		return s < .5 ? distance / (1 - ramp) : 1 - distance / (1 - ramp);
	}
	function arrivalTitle(element, reduced) {
		if (reduced || !element.animate) return;
		for (const animation of element.getAnimations()) animation.cancel();
		element.animate([{
			opacity: 0,
			transform: "translate3d(0,.42em,0)",
			clipPath: "inset(0 -4% 100%)"
		}, {
			opacity: 1,
			transform: "none",
			clipPath: "inset(-12% -4% -25%)"
		}], {
			duration: 820,
			easing: "cubic-bezier(.18,.74,.24,1)"
		});
	}
	function approach(value, target, velocity, dt, rate, epsilon = .001) {
		const delta = target - value;
		if (Math.abs(delta) < epsilon) return [target, 0];
		if (velocity * delta < 0) velocity = 0;
		const decay = Math.exp(-rate * dt);
		const change = (rate * delta - velocity) * dt;
		const next = target - (delta + change) * decay;
		if ((target - next) * delta <= 0) return [target, 0];
		return [next, (velocity + rate * change) * decay];
	}
	// exports/Union-Ceramic-Villa/js/palm-live-motion.js
	function scrollTarget(pos, goal, next, duration) {
		const delta = next - goal;
		const wanted = (goal - pos) * delta < 0 ? pos + delta : next;
		return Math.max(0, pos - .85, Math.min(duration, pos + .85, wanted));
	}
	function advanceWalk(pos, goal, velocity, dt, seeking) {
		return approach(pos, seeking ? goal : Math.max(pos - .195, Math.min(pos + .195, goal)), velocity, dt, seeking ? 38 : 28, 8e-4);
	}
	function glideWheel(pos, goal, velocity, dt) {
		const lead = Math.max(-.5, Math.min(.5, goal - pos));
		if (velocity * lead <= 0) velocity = 3.8 * lead;
		return approach(pos, pos + lead, velocity, dt, 11, .0016);
	}
	function turnAngle(current, target, dt, dragging) {
		const turn = 2 * Math.PI;
		const delta = current - target - turn * Math.round((current - target) / turn);
		if (Math.abs(delta) < 4e-4) return target;
		const returning = !dragging && target === 0;
		const tau = dragging ? .017 : returning ? .103 : .028;
		const step = delta * (1 - Math.exp(-dt / tau));
		return target + delta - (returning ? Math.max(-5 * dt, Math.min(5 * dt, step)) : step);
	}
	// exports/Union-Ceramic-Villa/js/palm-live.js
	const $ = (s) => document.querySelector(s);
	const canvas = $("#villa");
	const studio = $("#studio");
	const roomPicker = $("#roomPicker");
	const roomList = $("#rooms");
	const shortButton = $("#short");
	const longButton = $("#long");
	const playButton = $("#play");
	const playProgress = $("#play circle");
	const names = {
		path: "path",
		monolith: "entrance.monolith",
		floor: "living",
		feature: "living.feature"
	};
	const nameFor = (key) => names[key] || key;
	const labels = {
		path: "Entry paving",
		monolith: "Stone façade",
		feature: "TV wall",
		"kitchen.splash": "Splashback",
		"island.top": "Island",
		"pool.deck": "Deck",
		court: "Paving",
		treads: "Steps",
		"stair.wall": "Stair wall",
		"puja.back": "Backdrop",
		"powder.top": "Counter",
		"balcony.court": "Paving"
	};
	const labelFor = (k) => model.surfaces.get(k)?.label || labels[k] || (k.endsWith(".vanity") ? "Vanity" : k.endsWith(".wall") ? "Wall" : "Floor");
	const storage = "union-ceramic.villa.finishes.v1";
	const byId = new Map(COLLECTION.map((t) => [t.id, t]));
	const options = new URLSearchParams(location.search);
	const selections = {};
	try {
		Object.assign(selections, JSON.parse(localStorage.getItem(storage) || "{}"));
	} catch {}
	const tileFor = (key) => byId.get(selections[nameFor(key)]?.id);
	const reduced = matchMedia("(prefers-reduced-motion:reduce)");
	const touch = matchMedia("(pointer:coarse)").matches;
	const clamp = (v, min, high) => Math.min(high, Math.max(min, v));
	const thumb = (t) => assetURL("tiles/" + t.id + "/sm_diff.webp");
	let model;
	let route;
	let shortRoute;
	let fullRoute;
	let chapter = -1;
	let active;
	let drag = null;
	let picked = null;
	let pickOrigin = null;
	let pos = 0;
	let goal = 0;
	let pan = 0;
	let tilt = 0;
	let head = 0;
	let pitch = 0;
	let frame = 0;
	let last = 0;
	let velocity = 0;
	let move = null;
	let pending = null;
	let playing = null;
	let programY = -1;
	let lastWheel = -1e400;
	let gliding = false;
	let joins;
	let waterFrame = 0;
	let capture = false;
	let confirmation;
	history.scrollRestoration = "manual";
	const pixels = touch ? 180 : 310;
	function follow() {
		const y = Math.round(pos * pixels);
		if (y !== scrollY) scrollTo(0, y);
		programY = scrollY;
	}
	function updateTourButtons() {
		const selected = pending?.next || route;
		shortButton.setAttribute("aria-pressed", String(!selected.full));
		longButton.setAttribute("aria-pressed", String(selected.full));
		$("#tour").setAttribute("aria-busy", String(!!pending));
		const running = !!(pending?.resume || playing);
		playButton.title = running ? "Pause tour" : "Play tour";
		playButton.setAttribute("aria-label", playButton.title);
		playButton.setAttribute("aria-pressed", String(running));
	}
	function cancel() {
		const changed = playing || pending;
		playing = pending = move = null;
		if (changed) updateTourButtons();
	}
	function pause() {
		cancel();
		velocity = 0;
		goal = pos;
		follow();
	}
	function togglePlay() {
		if (!route) return;
		if (pending) {
			pending.resume = !pending.resume;
			updateTourButtons();
			return;
		}
		if (playing) {
			pause();
			return;
		}
		if (!studio.hidden) studioOpen(false);
		pause();
		head = pitch = 0;
		const end = pos >= route.duration ? 0 : route.duration;
		playing = {
			from: pos,
			end,
			age: 0,
			duration: Math.abs(end - pos)
		};
		updateTourButtons();
		schedule();
	}
	function setRoute(next, time) {
		route = next;
		pos = goal = time;
		velocity = 0;
		move = pending = null;
		chapter = -1;
		document.body.style.setProperty("--run", route.duration * pixels + "px");
		updateTourButtons();
		roomList.replaceChildren();
		for (const stop of route.stops) {
			const b = document.createElement("button");
			b.textContent = stop.title;
			b.onclick = () => {
				roomPicker.hidePopover();
				jump(stop.time);
			};
			roomList.append(b);
		}
		follow();
	}
	function switchTour(next) {
		if (!route) return;
		if (pending?.next === next) return;
		if (pending) pause();
		if (route === next) return;
		if (!studio.hidden) studioOpen(false);
		const resume = !!playing;
		let nearest = 0;
		for (const i of joins) if (Math.abs(route.timeAt(i) - pos) < Math.abs(route.timeAt(nearest) - pos)) nearest = i;
		jump(route.timeAt(nearest));
		pending = {
			next,
			time: next.timeAt(nearest),
			resume
		};
		updateTourButtons();
	}
	function showRoom(index) {
		chapter = index;
		const { id, title } = route.stops[index];
		$("#title").textContent = title;
		$("#room").setAttribute("aria-label", title + ", choose a room");
		arrivalTitle($("#title"), reduced.matches);
		if (location.protocol !== "file:") {
			const url = new URL(location.href);
			if (route.full) url.searchParams.set("tour", "long");
			else url.searchParams.delete("tour");
			url.hash = id;
			history.replaceState(null, "", url);
		}
		showAreas();
		roomList.querySelector("[aria-current]")?.removeAttribute("aria-current");
		roomList.children[index].setAttribute("aria-current", "location");
		sync();
	}
	function showAreas(surface = null, origin = null) {
		picked = surface;
		pickOrigin = origin;
		const keys = rooms[route.stops[chapter].id].slice(1);
		active = surface || keys[0];
		$("#studio h2").textContent = surface ? labelFor(surface) : "Surfaces";
		$("#scope").hidden = !surface;
		$("#areas").hidden = !!surface;
		$("#areas").replaceChildren();
		if (surface) return;
		for (const key of keys) {
			const b = document.createElement("button");
			b.dataset.key = key;
			b.textContent = labelFor(key);
			b.onclick = () => focusArea(key);
			$("#areas").append(b);
		}
	}
	function selectAt(x, y) {
		const selection = model.pick(x, y);
		if (!selection) {
			if (picked) studioOpen(false);
			return;
		}
		head = pan;
		pitch = tilt;
		showAreas(selection.surface, selection.origin);
		studio.classList.toggle("left", x > innerWidth / 2);
		studio.classList.toggle("top", y > innerHeight / 2);
		studioOpen(true);
		const marker = $("#pickMark");
		marker.style.left = x + "px";
		marker.style.top = y + "px";
		marker.animate([{
			opacity: 1,
			scale: reduced.matches ? 1 : .55
		}, {
			opacity: 0,
			scale: reduced.matches ? 1 : 1.35
		}], {
			duration: 720,
			easing: "ease-out"
		});
	}
	function paint(now) {
		frame = 0;
		const dt = last ? clamp((now - last) / 1e3, .001, .04) : 1 / 60;
		last = now;
		if (playing) {
			playing.age += dt;
			const { from, end, age, duration } = playing;
			const t = dolly(age / duration, Math.min(.24, .65 / duration));
			pos = goal = age >= duration ? end : from + (end - from) * t;
			follow();
			if (age >= duration) cancel();
		} else if (move) {
			move.age += dt;
			const t = Math.min(1, move.age / move.duration);
			pos = move.from + (goal - move.from) * dolly(t, Math.min(.24, .46 / move.duration));
			if (t === 1) {
				move = null;
				pos = goal;
			}
			follow();
		} else if (reduced.matches) {
			pos = goal;
			velocity = 0;
		} else {
			const advance = gliding ? glideWheel : advanceWalk;
			[pos, velocity] = advance(pos, goal, velocity, dt);
		}
		if (pending && pos === goal) {
			const { next, time, resume } = pending;
			setRoute(next, time);
			if (resume) togglePlay();
		}
		playProgress.setAttribute("stroke-dashoffset", String(1 - pos / route.duration));
		pan = reduced.matches ? head : turnAngle(pan, head, dt, drag);
		tilt = reduced.matches ? pitch : turnAngle(tilt, pitch, dt, drag);
		const revealing = model.updateReveals(now, reduced.matches);
		const poolInView = model.draw(route.at(pos), pan, tilt, reduced.matches ? 0 : now);
		if (capture) {
			capture = false;
			const filename = "Union-Ceramic-Villa-" + route.stops[chapter].id + ".jpg";
			canvas.toBlob((blob) => {
				if (!blob) return notify("Could not save this view");
				const a = document.createElement("a");
				a.href = URL.createObjectURL(blob);
				a.download = filename;
				a.click();
				setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
			}, "image/jpeg", .97);
		}
		const index = route.stops.findLastIndex((s) => pos >= s.start);
		if (chapter !== index) showRoom(index);
		canvas.dataset.position = pos.toFixed(3);
		if (revealing || playing || pos !== goal || head !== pan || tilt !== pitch) schedule();
		else if (poolInView && !reduced.matches) waterFrame = requestAnimationFrame(animateWater);
	}
	function animateWater(now) {
		waterFrame = 0;
		if (reduced.matches || document.hidden) return;
		if (now - last >= 1e3 / 30 - 1) {
			model.ripple(now);
			last = now;
		}
		waterFrame = requestAnimationFrame(animateWater);
	}
	function schedule() {
		if (waterFrame) {
			cancelAnimationFrame(waterFrame);
			waterFrame = 0;
		}
		if (route && !frame) {
			if (performance.now() - last > 100) last = 0;
			frame = requestAnimationFrame(paint);
		}
	}
	reduced.addEventListener("change", schedule);
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden) schedule();
	});
	function jump(value) {
		if (!route) return;
		if (picked) studioOpen(false);
		cancel();
		goal = clamp(value, 0, route.duration);
		velocity = 0;
		const distance = Math.abs(pos - goal);
		if (distance > .04 && !reduced.matches) move = {
			from: pos,
			age: 0,
			duration: .42 + distance * .46
		};
		else {
			pos = goal;
			scrollTo(0, Math.round(goal * pixels));
			programY = scrollY;
		}
		head = pitch = 0;
		schedule();
	}
	function step(dir) {
		if (!route) return;
		jump((dir > 0 ? route.stops.find((s) => s.time > goal + .01) : route.stops.findLast((s) => s.time < goal - .01))?.time ?? (dir > 0 ? route.duration : 0));
	}
	function sync() {
		const t = tileFor(active);
		const { data } = model.surfaces.get(active);
		const sample = t || byId.get(data.catalogue);
		const src = sample ? thumb(sample) : assetURL("models/palm-live/" + data.texture);
		$("#sample").style.backgroundImage = "url(\"" + src + "\")";
		$("#choice").textContent = sample?.name || data.name;
		$("#before").disabled = !Object.keys(selections).length;
		$("#rotate").disabled = $("#reset").disabled = !t;
		$("#rotate").setAttribute("aria-pressed", String(!!selections[nameFor(active)]?.rotate));
		for (const b of $("#areas").children) b.setAttribute("aria-pressed", String(active === b.dataset.key));
		if (!studio.hidden) for (const b of $("#designs").children) b.setAttribute("aria-pressed", String(sample?.id === b.dataset.id));
	}
	function focusArea(key) {
		active = key;
		jump(key === "path" ? route.timeAt(45) : key === "monolith" ? route.timeAt(60) : route.stops[chapter].time);
		if (labelFor(key) === "Floor" || [
			"pool.deck",
			"court",
			"balcony.court",
			"treads"
		].includes(key)) pitch = -.63;
		if (key === "path") pitch = -.44;
		if (key === "feature") head = -.46;
		if (key === "monolith") head = -.86;
		if (key.endsWith(".vanity") || key.endsWith(".top")) pitch = -.34;
		sync();
	}
	function persist(id) {
		try {
			const data = JSON.parse(localStorage.getItem(storage) || "{}");
			if (selections[id]) data[id] = selections[id];
			else delete data[id];
			localStorage.setItem(storage, JSON.stringify(data));
			return true;
		} catch {
			notify("Storage unavailable · changes last for this visit");
			return false;
		}
	}
	async function apply(tile, rotate = false) {
		const key = active, id = nameFor(key);
		try {
			compare(false);
			const animation = reduced.matches ? null : { origin: pickOrigin };
			if (!await model.finish(key, tile, rotate, animation)) return;
			if (tile) selections[id] = {
				id: tile.id,
				rotate
			};
			else delete selections[id];
			persist(id);
			sync();
			schedule();
		} catch {
			if (active === key) $("#choice").textContent = "Could not load this finish. Please retry.";
		}
	}
	function studioOpen(on) {
		studio.hidden = !on;
		document.body.classList.toggle("editing", on);
		$("#edit").setAttribute("aria-expanded", String(on));
		if (on) {
			compare(false);
			pause();
			sync();
			$("#done").focus({ preventScroll: true });
		} else {
			studio.classList.remove("left", "top");
			if (picked) {
				showAreas();
				sync();
			} else head = pitch = 0;
			schedule();
			$("#edit").focus({ preventScroll: true });
		}
	}
	const featured = [
		"ukrain_black",
		"wild_onyx",
		"statuario_ice",
		"katni_natural",
		"statuario_red"
	];
	for (const t of [...featured.map((id) => byId.get(id)), ...COLLECTION.filter((t) => !featured.includes(t.id))]) {
		const b = document.createElement("button"), img = new Image();
		b.dataset.id = t.id;
		b.title = t.name;
		b.setAttribute("aria-label", t.name);
		img.alt = "";
		img.loading = "lazy";
		img.src = thumb(t);
		b.append(img);
		b.onclick = () => apply(t);
		$("#designs").append(b);
	}
	shortButton.onclick = () => switchTour(shortRoute);
	longButton.onclick = () => switchTour(fullRoute);
	playButton.onclick = togglePlay;
	function notify(message) {
		const note = $("#confirmation");
		note.textContent = message;
		note.hidden = false;
		clearTimeout(confirmation);
		confirmation = setTimeout(() => note.hidden = true, 2400);
	}
	const tools = $("#options");
	tools.addEventListener("beforetoggle", (e) => {
		if (e.newState === "open") {
			if (!route) {
				e.preventDefault();
				return;
			}
			pause();
			if (!studio.hidden) studioOpen(false);
		}
	});
	$("#evening").onclick = (e) => {
		const b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true";
		b.setAttribute("aria-pressed", String(on));
		b.textContent = on ? "Switch to daylight" : "Switch to evening";
		model.evening(on);
		tools.hidePopover();
		schedule();
	};
	function compare(on) {
		if ($("#after").hidden === !on) return;
		model.originals(on);
		$("#after").hidden = !on;
		$("#before").textContent = on ? "Show my design" : "Show original tiles";
		schedule();
	}
	$("#before").onclick = () => {
		compare($("#after").hidden);
		tools.hidePopover();
	};
	$("#after").onclick = () => compare(false);
	$("#capture").onclick = () => {
		tools.hidePopover();
		capture = true;
		schedule();
	};
	$("#edit").onclick = () => studioOpen(studio.hidden);
	$("#done").onclick = () => studioOpen(false);
	$("#reset").onclick = () => apply(null);
	$("#rotate").onclick = () => apply(tileFor(active), !selections[nameFor(active)]?.rotate);
	$("#home").onclick = () => {
		head = pitch = 0;
		schedule();
	};
	roomPicker.addEventListener("beforetoggle", (e) => {
		if (e.newState !== "open") return;
		if (!route) {
			e.preventDefault();
			return;
		}
		if (!studio.hidden) studioOpen(false);
		pause();
	});
	roomPicker.addEventListener("toggle", (e) => {
		if (e.newState !== "open") return;
		const current = roomList.children[chapter];
		current?.focus({ preventScroll: true });
		if (current) roomList.scrollTop = current.offsetTop - (roomList.clientHeight - current.offsetHeight) / 2;
	});
	roomList.onkeydown = (e) => {
		const index = Array.from(roomList.children).indexOf(e.target);
		const last = roomList.childElementCount - 1;
		const next = {
			ArrowDown: index + 1,
			ArrowUp: index - 1,
			Home: 0,
			End: last
		}[e.key];
		if (next === void 0) return;
		e.preventDefault();
		const button = roomList.children[clamp(next, 0, last)];
		button.focus({ preventScroll: true });
		button.scrollIntoView({ block: "nearest" });
	};
	$("#fullscreen").hidden = !document.fullscreenEnabled;
	$("#fullscreen").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
	if (touch) $("#guide").textContent = "Swipe to walk · Tap a wall or tile";
	canvas.onpointerdown = (e) => {
		if (!route || roomPicker.matches(":popover-open") || e.button !== 0 || !e.isPrimary) return;
		canvas.setPointerCapture(e.pointerId);
		drag = {
			x: e.clientX,
			y: e.clientY,
			id: e.pointerId,
			head,
			pitch,
			moved: false,
			threshold: e.pointerType === "touch" ? 9 : 5
		};
	};
	canvas.onpointermove = (e) => {
		if (drag?.id !== e.pointerId) return;
		if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < drag.threshold) return;
		drag.moved = true;
		const factor = 2.8 / Math.max(canvas.clientWidth, 500);
		head = drag.head + (e.clientX - drag.x) * factor;
		pitch = clamp(drag.pitch + (e.clientY - drag.y) * factor, -1.37, 1.36);
		schedule();
	};
	canvas.onpointerup = (e) => {
		if (drag?.id !== e.pointerId) return;
		const tap = !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < drag.threshold;
		drag = null;
		if (tap) selectAt(e.clientX, e.clientY);
	};
	canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
		if (drag?.id === e.pointerId) drag = null;
	};
	addEventListener("wheel", (e) => {
		if (e.deltaY && !e.ctrlKey) lastWheel = performance.now();
	}, { passive: true });
	addEventListener("scroll", () => {
		if (!route || Math.abs(scrollY - programY) < .6) return;
		gliding = performance.now() - lastWheel < 120;
		drag = null;
		const next = clamp(scrollY / pixels, 0, route.duration);
		if (roomPicker.matches(":popover-open")) roomPicker.hidePopover();
		const previous = move || playing ? pos : goal;
		programY = -1;
		cancel();
		goal = reduced.matches ? next : scrollTarget(pos, previous, next, route.duration);
		if (Math.abs(goal - next) * pixels > .5) {
			scrollTo(0, Math.round(goal * pixels));
			programY = scrollY;
		}
		if (!studio.hidden) studioOpen(false);
		schedule();
	}, { passive: true });
	addEventListener("resize", () => {
		if (!model || !canvas.clientWidth || !canvas.clientHeight) return;
		model.resize();
		schedule();
	});
	addEventListener("keydown", (e) => {
		if (!route || e.altKey || e.metaKey || e.ctrlKey || roomPicker.matches(":popover-open") || tools.matches(":popover-open")) return;
		if (e.key === " " && e.target.closest("button") && e.target.matches(":focus-visible")) return;
		const run = {
			Home: () => jump(0),
			End: () => jump(route.duration),
			PageDown: () => step(1),
			PageUp: () => step(-1),
			" ": togglePlay,
			ArrowLeft: () => {
				head += .13;
			},
			ArrowRight: () => {
				head -= .13;
			},
			Escape: () => {
				pause();
				if (studio.hidden) $("#home").click();
				else studioOpen(false);
			}
		}[e.key];
		if (run) {
			e.preventDefault();
			run();
			schedule();
		}
	});
	function fail(error) {
		console.error(error);
		const loading = $("#loading");
		loading.hidden = false;
		loading.classList.remove("ready");
		loading.classList.add("error");
		$("#retry").hidden = false;
		const detail = error?.message ? ` (${String(error.message).slice(0, 140)})` : "";
		$("#message").textContent = "Could not open the 3D villa. Check the extracted files and enable graphics acceleration in your browser." + detail;
	}
	canvas.addEventListener("webglcontextlost", (e) => {
		e.preventDefault();
		fail(Error("Graphics context lost"));
	});
	canvas.addEventListener("webglcontextrestored", () => location.reload());
	async function init() {
		model = await createLive(canvas, (n) => {
			const v = Math.min(100, Math.round(n));
			$("#loading").style.setProperty("--progress", String(v));
			$("progress").value = v;
			const pct = $("#percent");
			if (pct) pct.textContent = v + "%";
			const label = v < 48 ? "Downloading full 3D architecture"
				: v < 72 ? "Loading marble, stone & finishes"
				: v < 82 ? "Assembling both floors"
				: v < 94 ? "Crafting daylight & reflections"
				: v < 100 ? "Perfecting every surface"
				: "Welcome inside";
			$("#message").textContent = label;
		});
		shortRoute = buildRoute(model, false);
		fullRoute = buildRoute(model, true);
		joins = sharedFrames(shortRoute, fullRoute, model.poses.length);
		async function restoreFinish(key) {
			const tile = tileFor(key);
			if (!tile) return;
			try {
				await model.finish(key, tile, !!selections[nameFor(key)].rotate);
			} catch {
				delete selections[nameFor(key)];
			}
		}
		for (const key of Object.keys(selections)) if (key.startsWith("panel~")) model.restore(key);
		for (const key of model.surfaces.keys()) await restoreFinish(key);
		const id = location.hash.slice(1);
		const start = ["long", "full"].includes(options.get("tour")) || Object.hasOwn(rooms, id) && !highlights.includes(id) ? fullRoute : shortRoute;
		setRoute(start, start.stops.find((s) => s.id === id)?.time || 0);
		paint(performance.now());
		$("#loading").hidden = true;
	}
	init().catch(fail);
})();
