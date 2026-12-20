/* ============================================================
   SUPER WHITE WASHING POWDER — FACTORY MANAGEMENT
   ============================================================ */

const DB_KEY = 'superwhite_factory_v1_db';
const USERS_KEY = 'superwhite_factory_v1_users';
const SESSION_KEY = 'superwhite_factory_v1_session';

const SAMPLE_ROWS = [{"Name": "Super White Washing Powder 250 g", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 500 g", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 1 kg", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 2 kg", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 5 kg", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 10 kg", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}, {"Name": "Super White Washing Powder 25 kg", "Barcode": "", "Group": "Washing Powder", "Price": 0, "Cost": 0, "Stock": 0, "Expiry": "", "Batch": ""}];
const DEFAULT_AI = {"Washing Powder":["washing powder","detergent","super white"],"Cleaning Products":["cleaner","cleaning","soap"]};

let DB = {
  products:[], sales:[], customers:[], groups:[], suppliers:[], purchases:[],
  returns:[], arrears_payments:[], closings:[], holds:[], materials:[], materialPurchases:[], productionRuns:[], factoryExpenses:[],
  aiRules:{...DEFAULT_AI}, settings:{storeName:"SUPER WHITE WASHING POWDER",address:"",phone:"",lastReceiptNo:1000,receiptSize:"80",logo:""}
};
let USERS = [{username:"admin",password:"admin123",role:"owner"}];
let SESSION = null;
let currentCart = [], extraCharges = [], purchaseItems = [], returnItems = [];
let currentHoldId = null, currentReportType = 'sales', lastReportData = [];

/* ---------- Storage ---------- */
function loadAll(){
  try{
    const d = localStorage.getItem(DB_KEY); if(d) DB = {...DB, ...JSON.parse(d)};
    const u = localStorage.getItem(USERS_KEY); if(u) USERS = JSON.parse(u);
    const se = localStorage.getItem(SESSION_KEY); if(se) SESSION = JSON.parse(se);
  }catch(e){console.warn(e);}
  if(!DB.products)DB.products=[]; if(!DB.sales)DB.sales=[]; if(!DB.customers)DB.customers=[];
  if(!DB.groups)DB.groups=[]; if(!DB.suppliers)DB.suppliers=[]; if(!DB.purchases)DB.purchases=[];
  if(!DB.returns)DB.returns=[]; if(!DB.arrears_payments)DB.arrears_payments=[]; if(!DB.closings)DB.closings=[];
  normalizeFactory(DB); if(!DB.holds)DB.holds=[]; if(!DB.settings)DB.settings={storeName:"SUPER WHITE WASHING POWDER",address:"",phone:"",lastReceiptNo:1000,receiptSize:"80",logo:""};
}
function lockBrand(){ DB.settings={storeName:'SUPER WHITE WASHING POWDER',address:"",phone:"",receiptSize:"80",logo:validLogo(DB.settings?.logo),lastReceiptNo:DB.sales.reduce((m,s)=>Math.max(m,Number(String(s.receiptNo).split("-").pop())||0),Math.max(1000,Number(DB.settings?.lastReceiptNo)||0))}; }
function saveAll(){
  lockBrand();
  localStorage.setItem(DB_KEY, JSON.stringify(DB));
  localStorage.setItem(USERS_KEY, JSON.stringify(USERS));
}
function toast(msg,type='ok'){
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast show'+(type==='err'?' err':type==='info'?' info':'');
  clearTimeout(t._tm); t._tm = setTimeout(()=>{t.className='toast';},2500);
}
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function fmt(n){ return 'Rs '+(Number(n)||0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,','); }
function today(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function localDay(value){const d=new Date(value);return Number.isNaN(d.getTime())?"":d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function nowStr(){ return new Date().toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}); }
function daysUntil(d){ if(!d)return null; return Math.floor((new Date(d)-new Date())/86400000); }
function esc(s){ return String(s||'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function nextDate(d){ const x=new Date(); x.setDate(x.getDate()+d); return x.toISOString().slice(0,10); }

/* ---------- Login ---------- */
function doLogin(){
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPass').value;
  const user = USERS.find(x=>x.username===u && x.password===p);
  if(!user){ toast('Wrong username/password','err'); return; }
  SESSION = {username:user.username,role:user.role};
  localStorage.setItem(SESSION_KEY, JSON.stringify(SESSION));
  showApp();
}
function doLogout(){
  closeDrawer();
  if(!confirm('Logout?'))return;
  SESSION = null; localStorage.removeItem(SESSION_KEY);
  document.getElementById('loginScreen').style.display='flex';
  document.getElementById('sidebar').style.display='none';
  document.getElementById('mainApp').style.display='none';
}
function showApp(){
  document.getElementById('loginScreen').style.display='none';
  document.getElementById('sidebar').style.display='flex';
  document.getElementById('mainApp').style.display='flex';
  document.getElementById('currentUserLabel').textContent = '👤 '+SESSION.username+' ('+SESSION.role+')';
  applyRolePermissions();
  navigateTo("dashboard");
  initAfterLogin();
}
function applyRolePermissions(){
  const r = SESSION.role;
  // Cashier: only POS, sales, customers, arrears, expiry
  const cashierAllowed = ['billing','sales','customers','arrears','expiry','dashboard'];
  document.querySelectorAll('#navMenu button').forEach(b=>{
    const p = b.dataset.page;
    if(r==='cashier' && !cashierAllowed.includes(p)) b.style.display='none';
    else b.style.display='flex';
  });
  document.querySelectorAll('[data-mobile]').forEach(b=>b.hidden=r==='cashier'&&!cashierAllowed.includes(b.dataset.mobile));
  document.getElementById('factoryQuick').hidden=r==='cashier';
  document.getElementById('factoryStats').hidden=r==='cashier';
}

/* ---------- Navigation ---------- */
function closeDrawer(){document.getElementById('sidebar').classList.remove('drawer-open');document.getElementById('navOverlay').classList.remove('drawer-open');document.getElementById('mobileMenu').setAttribute('aria-expanded','false');}
function toggleDrawer(){const open=!document.getElementById('sidebar').classList.contains('drawer-open');document.getElementById('sidebar').classList.toggle('drawer-open',open);document.getElementById('navOverlay').classList.toggle('drawer-open',open);document.getElementById('mobileMenu').setAttribute('aria-expanded',String(open));}
function navigateTo(page){const b=[...document.querySelectorAll('#navMenu button')].find(x=>x.dataset.page===page);if(b&&b.style.display!=='none')b.click();}
document.querySelectorAll('#navMenu button').forEach(b=>{
  b.onclick = ()=>{
    if(!SESSION||b.style.display==='none')return;
    closeDrawer(); document.querySelector('.page-wrap').scrollTop=0;
    document.querySelectorAll('[data-mobile]').forEach(x=>x.classList.toggle('active',x.dataset.mobile===b.dataset.page));
    document.querySelectorAll('#navMenu button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    const page = b.dataset.page;
    document.getElementById(page).classList.add('active');
    document.getElementById('topTitle').textContent = b.textContent.trim();
    if(page==='dashboard') renderDashboard();
    if(page==='materials')renderMaterials();
    if(page==='materialPurchases')renderMaterialPurchases();
    if(page==='production')renderProduction();
    if(page==='expenses')renderFactoryExpenses();
    if(page==='products'){ renderProducts(); refreshGroupDatalist(); }
    if(page==='billing'){ renderProductTiles(); renderCart(); }
    if(page==='purchases'){ renderPurchaseSelectors(); renderPurchaseItems(); renderPurchaseHistory(); }
    if(page==='suppliers'){ renderSuppliers(); renderSupplierSelect(); }
    if(page==='sales') renderSales();
    if(page==='returns') renderReturnHistory();
    if(page==='customers') renderCustomers();
    if(page==='arrears'){ renderArrearsSelect(); renderArrearsHistory(); }
    if(page==='expiry') renderExpiry();
    if(page==='lowstock') renderLowStock();
    if(page==='reports'){ document.getElementById('rep_from').value=document.getElementById('rep_from').value||today(); document.getElementById('rep_to').value=document.getElementById('rep_to').value||today(); }
    if(page==='closing') renderClosing();
    if(page==='groups') renderGroups();
    if(page==='users') renderUsers();
  };
});

/* ---------- Clock ---------- */
setInterval(()=>{ const el=document.getElementById('liveClock'); if(el)el.textContent=nowStr(); },1000);

/* ---------- AI Group ---------- */
function aiDetectGroup(name){
  const n=(name||'').toLowerCase(); let best=null,score=0;
  for(const [g,kws] of Object.entries(DB.aiRules)){
    for(const kw of kws){ if(n.includes(kw.toLowerCase()) && kw.length>score){score=kw.length;best=g;} }
  }
  return best||'Uncategorized';
}

/* ---------- Products ---------- */
function refreshGroupDatalist(){
  const dl=document.getElementById('groupList');
  const groups=new Set([...DB.groups,...DB.products.map(p=>p.group).filter(Boolean)]);
  dl.innerHTML=[...groups].map(g=>`<option value="${esc(g)}">`).join('');
}
function saveProduct(){
  const name = document.getElementById('p_name').value.trim();
  const price = parseFloat(document.getElementById('p_price').value)||0;
  if(!name||price<=0){ toast('Name aur price zaroori','err'); return; }
  const editId = document.getElementById('p_editId').value;
  const barcode = document.getElementById('p_barcode').value.trim();
  const cost = Number(document.getElementById('p_cost').value||0);
  const qty = Number(document.getElementById('p_qty').value||0);
  if(!Number.isFinite(price)||!validMoney(cost)||!Number.isInteger(qty)||qty<0){toast('Enter valid cost and whole pack quantity','err');return;}
  const expiry = document.getElementById('p_expiry').value;
  const groupInput = document.getElementById('p_group').value.trim();
  const batch = document.getElementById('p_batch').value.trim();
  const group = groupInput || aiDetectGroup(name);
  const manualGroup = !!groupInput;
  const imgFile = document.getElementById('p_imgfile').files[0];
  const remoteImg = document.getElementById('p_imgpreview').dataset.remoteUrl||'';

  // Barcode uniqueness check
  if(barcode){
    const existing = DB.products.find(x=>x.barcode===barcode && x.id!==editId);
    if(existing){ toast('Barcode already exists: '+existing.name,'err'); return; }
  }

  const finish = (imgData)=>{
    if(editId){
      const p = DB.products.find(x=>x.id===editId);
      if(p){ Object.assign(p,{name,barcode,price,cost,qty,expiry,group,groupManual:manualGroup,batch}); if(imgData)p.image=imgData; toast('Updated'); }
    } else {
      DB.products.push({id:uid(),name,barcode,price,cost,qty,expiry,group,groupManual:manualGroup,batch,image:imgData||null,createdAt:new Date().toISOString()});
      toast('Added');
    }
    saveAll(); resetProductForm(); renderProducts(); refreshGroupDatalist(); renderDashboard(); renderProductTiles();
  };
  if(imgFile){ const r=new FileReader(); r.onload=e=>finish(e.target.result); r.readAsDataURL(imgFile); }
  else if(remoteImg) finish(remoteImg);
  else finish(null);
}
function resetProductForm(){
  ['p_editId','p_name','p_barcode','p_price','p_cost','p_qty','p_expiry','p_group','p_batch'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('p_qty').value='0'; document.getElementById('p_imgfile').value='';
  const prev=document.getElementById('p_imgpreview'); prev.style.display='none'; prev.src=''; prev.dataset.remoteUrl='';
}
function editProduct(id){
  const p=DB.products.find(x=>x.id===id); if(!p)return;
  document.getElementById('p_editId').value=p.id;
  document.getElementById('p_name').value=p.name;
  document.getElementById('p_barcode').value=p.barcode||'';
  document.getElementById('p_price').value=p.price;
  document.getElementById('p_cost').value=p.cost||'';
  document.getElementById('p_qty').value=p.qty||0;
  document.getElementById('p_expiry').value=p.expiry||'';
  document.getElementById('p_group').value=p.group||'';
  document.getElementById('p_batch').value=p.batch||'';
  const prev=document.getElementById('p_imgpreview');
  if(p.image){prev.src=p.image;prev.style.display='inline-block';}else{prev.style.display='none';prev.src='';}
  navigateTo("products");document.querySelector(".page-wrap").scrollTo({top:0,behavior:"smooth"});
}
function deleteProduct(id){
  if(DB.productionRuns.some(r=>r.productId===id)||DB.sales.some(r=>r.items.some(i=>i.productId===id))||DB.purchases.some(r=>r.items.some(i=>i.productId===id))){toast('Cannot delete product with transaction history.','err');return;}
  if(!confirm('Delete?'))return;
  DB.products=DB.products.filter(x=>x.id!==id);
  saveAll(); renderProducts(); renderDashboard(); renderProductTiles(); toast('Deleted');
}
function renderProducts(){
  const q=(document.getElementById('prodSearch')?.value||'').toLowerCase();
  const tbody=document.querySelector('#prodTable tbody');
  const list=DB.products.filter(p=>!q||p.name.toLowerCase().includes(q)||(p.barcode||'').includes(q)||(p.group||'').toLowerCase().includes(q));
  document.getElementById('prodCount').textContent=`(${list.length})`;
  tbody.innerHTML=list.map(p=>{
    const d=daysUntil(p.expiry);
    const exp=p.expiry?(d<0?'<span class="badge bg-danger">Expired</span>':d<=90?`<span class="badge bg-warn">${d}d</span>`:`<span class="badge bg-ok">${p.expiry}</span>`):'—';
    const img=p.image?`<img src="${p.image}" class="img-thumb" onclick="showImg('${p.image}')">`:'—';
    const stock=p.qty<=0?'<span class="badge bg-danger">Out</span>':p.qty<10?`<span class="badge bg-warn">${p.qty}</span>`:`<span class="badge bg-ok">${p.qty}</span>`;
    return `<tr><td>${img}</td><td><b>${esc(p.name)}</b></td><td>${esc(p.barcode||'—')}</td><td><span class="group-tag">${esc(p.group||'')}</span></td><td>${fmt(p.price)}</td><td>${stock}</td><td>${exp}</td><td>${esc(p.batch||'—')}</td><td><button class="btn small" onclick="editProduct('${p.id}')">✏️</button><button class="btn small warn" onclick="deleteProduct('${p.id}')">🗑️</button><button class="btn small alt" onclick="showProductQR('${p.id}')">QR</button></td></tr>`;
  }).join('')||'<tr><td colspan="9" style="text-align:center;color:#999;padding:14px">No products</td></tr>';
}
function showImg(src){ document.getElementById('modalTitle').textContent='Image'; document.getElementById('modalBody').innerHTML=`<img src="${src}" style="max-width:100%;max-height:60vh;display:block;margin:auto">`; document.getElementById('modal').classList.add('show'); }
function showProductQR(id){
  if(!window.QRCode){toast('QR library unavailable. Connect to internet.','err');return;}
  const p=DB.products.find(x=>x.id===id); if(!p)return;
  const data=JSON.stringify({name:p.name,price:p.price,barcode:p.barcode,group:p.group});
  document.getElementById('modalTitle').textContent='QR: '+p.name;
  document.getElementById('modalBody').innerHTML=`<div style="text-align:center"><div id="qrHolder" class="qr-box"></div><p style="font-size:10px;margin-top:4px;word-break:break-all">${esc(data)}</p><button class="btn small" onclick="printQR()">🖨️</button></div>`;
  document.getElementById('modal').classList.add('show');
  setTimeout(()=>{new QRCode(document.getElementById('qrHolder'),{text:data,width:150,height:150});},50);
}
function printQR(){ const w=window.open('','_blank'); w.document.write(`<html><head><title>QR</title><\/head><body onload="window.print();window.close()">${document.getElementById('qrHolder').outerHTML}<script>if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));}</script>
<\/body><\/html>`); }

/* ---------- Excel Import/Export Products ---------- */
function importProductsExcel(){
  document.getElementById('importFile').click();
}
function validLogo(v){return typeof v==='string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';}
function refreshLogo(){for(const id of ['loginLogo','sidebarLogo']){const el=document.getElementById(id);const logo=validLogo(DB.settings.logo);el.hidden=!logo;if(logo)el.src=logo;else el.removeAttribute('src');}document.getElementById('brandTools').hidden=SESSION?.role!=='owner';}
function uploadLogo(e){const f=e.target.files[0];e.target.value='';if(!f||SESSION?.role!=='owner')return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>1000000){toast('Choose PNG, JPG or WebP under 1 MB','err');return;}const r=new FileReader();r.onload=()=>{DB.settings.logo=validLogo(r.result);saveAll();refreshLogo();toast('Logo saved');};r.readAsDataURL(f);}
function removeLogo(){if(SESSION?.role!=='owner')return;DB.settings.logo='';saveAll();refreshLogo();}
const PRODUCT_HEADERS=['Name','Barcode','Group','Price','Cost','Stock','Expiry','Batch'];
function productWorkbook(rows,name){if(!window.XLSX){toast('Excel library unavailable. Connect to internet.','err');return;}const wb=XLSX.utils.book_new();const ws=XLSX.utils.json_to_sheet(rows,{header:PRODUCT_HEADERS});ws['!cols']=[{wch:30},{wch:22},{wch:22},{wch:14},{wch:14},{wch:12},{wch:16},{wch:16}];XLSX.utils.book_append_sheet(wb,ws,'Products');const help=XLSX.utils.aoa_to_sheet([['Product import instructions'],['Name and Price are required. Price must be greater than zero.'],['Barcode: format cells as Text before typing, to retain leading zeros.'],['Stock is actual quantity, not additional quantity.'],['Expiry: YYYY-MM-DD or Excel date.'],['Matching barcode or name + batch updates existing product.'],['Starter rows have zero placeholder prices and stock. Enter actual positive selling prices before import.']]);help['!cols']=[{wch:95}];XLSX.utils.book_append_sheet(wb,help,'Instructions');XLSX.writeFile(wb,name+'.xlsx');}
function downloadTemplate(sample){productWorkbook(sample?SAMPLE_ROWS:[] ,sample?'SW_Sample_Products':'SW_Blank_Product_Template');}
function handleImportFile(e){const f=e.target.files[0];e.target.value='';if(!f)return;if(!window.XLSX){toast('Excel library unavailable','err');return;}const r=new FileReader();r.onload=ev=>{try{const wb=XLSX.read(ev.target.result,{type:'array',cellDates:true});const ws=wb.Sheets.Products||wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{defval:''});const next=DB.products.map(p=>({...p}));let added=0,updated=0;const errors=[];rows.forEach((raw,i)=>{const row=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k.trim().toLowerCase(),v]));const name=String(row.name||'').trim(),barcode=String(row.barcode||'').trim(),batch=String(row.batch||'').trim(),price=Number(row.price),cost=Number(row.cost||0),qty=Number(row.stock||0);let expiry=row.expiry||'';if(expiry instanceof Date)expiry=expiry.toISOString().slice(0,10);else expiry=String(expiry).trim();if(!name||!Number.isFinite(price)||price<=0||!Number.isFinite(cost)||cost<0||!Number.isInteger(qty)||qty<0||(expiry&&!/^\d{4}-\d{2}-\d{2}$/.test(expiry))){errors.push(i+2);return;}const byName=next.find(p=>p.name.toLowerCase()===name.toLowerCase()&&(p.batch||'')===batch);const p=barcode?(next.find(p=>p.barcode===barcode)|| (byName&&!byName.barcode?byName:null)):byName;const data={name,barcode:barcode||p?.barcode||'',batch,price,cost,qty,expiry,group:String(row.group||'').trim()||aiDetectGroup(name),groupManual:!!row.group};if(p){Object.assign(p,data);updated++;}else{next.push({...data,id:uid(),image:null,createdAt:new Date().toISOString()});added++;}});if(!added&&!updated){alert('No valid products. Invalid rows: '+errors.join(', '));return;}if(!confirm(`Import preview: ${added} new, ${updated} updated, ${errors.length} invalid. Invalid rows: ${errors.join(', ')||'none'}. Existing stock will be replaced. Continue?`))return;DB.products=next;saveAll();renderProducts();refreshGroupDatalist();renderDashboard();renderProductTiles();renderPurchaseSelectors();toast(`${added} added, ${updated} updated, ${errors.length} skipped`);}catch(err){toast('Import error: '+err.message,'err');}};r.readAsArrayBuffer(f);}
function exportProductsExcel(){productWorkbook(DB.products.map(p=>({Name:p.name,Barcode:p.barcode||'',Group:p.group,Price:p.price,Cost:p.cost||0,Stock:p.qty,Expiry:p.expiry||'',Batch:p.batch||''})),'SW_Products');}

/* ---------- POS ---------- */
function renderProductTiles(){
  const grid=document.getElementById('prodTileGrid'); if(!grid)return;
  const q=(document.getElementById('billProdSearch')?.value||'').toLowerCase();
  const list=DB.products.filter(p=>!q||p.name.toLowerCase().includes(q)||(p.barcode||'').includes(q)||(p.group||'').toLowerCase().includes(q));
  if(!list.length){grid.innerHTML='<div style="padding:14px;text-align:center;color:#999;font-weight:700">No products</div>';return;}
  grid.innerHTML=list.map(p=>{
    const out=(p.qty||0)<=0||p.price<=0;
    const img=p.image?`<img src="${p.image}" class="p-img">`:`<div class="p-img-ph"></div>`;
    const batchLabel = p.batch?`<div class="p-batch">${esc(p.batch.slice(0,6))}</div>`:'';
    return `<div class="prod-tile ${out?'out':''}" onclick="tapAdd('${p.id}')">${img}${batchLabel}<div class="p-name">${esc(p.name)}</div><div class="p-price">${p.price>0?fmt(p.price):"Set price"}</div><div class="p-meta">Stock: ${p.qty||0}${out?' ❌':''}</div></div>`;
  }).join('');
}
function handleBarcodeSearch(code){
  const barcode = code.trim();
  if(!barcode) return;
  const p = DB.products.find(x=>x.barcode===barcode);
  if(!p){ toast('No product with barcode: '+barcode,'err'); return; }
  tapAdd(p.id);
}
function tapAdd(id){
  const p=DB.products.find(x=>x.id===id); if(!p)return;
  if((p.qty||0)<=0){toast('Out of stock','err');return;}
  if(!Number.isFinite(p.price)||p.price<=0){toast('Set the actual selling price in Finished Products first.','err');return;}
  // Expiry warning
  const d = daysUntil(p.expiry);
  if(p.expiry && d<0){ if(!confirm(`⚠️ ${p.name} EXPIRED ${Math.abs(d)} din pehle! Phir bhi add karein?`))return; }
  else if(p.expiry && d<=30){ if(!confirm(`⚠️ ${p.name} ${d} din mein expire hoga. Continue?`))return; }
  const ex=currentCart.find(c=>c.productId===id);
  if(ex){if(ex.qty+1>p.qty){toast('❌ Stock limit','err');return;}ex.qty++;}
  else currentCart.push({productId:id,name:p.name,price:p.price,qty:1,stockAtSale:p.qty,group:p.group,expiry:p.expiry,batch:p.batch});
  renderCart(); toast('✅ Added');
}
function renderCart(){
  const items=document.getElementById('cartItems');
  const count=document.getElementById('cartCount');
  if(!items)return;
  count.textContent=currentCart.reduce((s,c)=>s+c.qty,0)+' items';
  items.innerHTML=currentCart.map((c,i)=>`<div class="cart-item"><div class="ci-name">${esc(c.name)}<br><small style="color:#999">${fmt(c.price)}</small></div><div class="ci-qty"><button onclick="changeQty(${i},-1)">−</button><input aria-label="Pack quantity" type="number" min="1" step="1" value="${c.qty}" onchange="setCartQty(${i},this.value)"><button onclick="changeQty(${i},1)">+</button></div><div class="ci-total">${fmt(c.price*c.qty)}</div><button class="ci-del" onclick="removeCart(${i})">✕</button></div>`).join('')||'<div style="padding:12px;text-align:center;color:#999;font-weight:700;font-size:11px">Cart khali</div>';

  const sub=currentCart.reduce((s,c)=>s+c.price*c.qty,0);
  document.getElementById('cartSubtotal').textContent=fmt(sub);

  const extraDiv=document.getElementById('extraLines');
  extraDiv.innerHTML=extraCharges.map((e,i)=>`<div class="cart-line extra"><span>${esc(e.label)} <button onclick="removeExtra(${i})" style="background:none;border:none;color:#c0392b;cursor:pointer;font-weight:900">✕</button></span><span>+${fmt(e.amount)}</span></div>`).join('');
  const extraTotal=extraCharges.reduce((s,e)=>s+e.amount,0);

  const discPct=parseFloat(document.getElementById('cartDiscountPct').value)||0;
  const discFlat=parseFloat(document.getElementById('cartDiscount').value)||0;
  const taxPct=parseFloat(document.getElementById('cartTaxPct').value)||0;
  const discAmount = discFlat + (sub * discPct/100);
  const afterDisc = Math.max(0, sub - discAmount);
  const taxAmount = afterDisc * taxPct/100;
  const grand = afterDisc + extraTotal + taxAmount;
  document.getElementById('cartGrand').textContent=fmt(grand);

  const rec=parseFloat(document.getElementById('cartReceived').value)||0;
  document.getElementById('cartChange').textContent=fmt(Math.max(0, rec-grand));
}
function setCartQty(i,value){const c=currentCart[i],p=DB.products.find(x=>x.id===c?.productId),n=Number(value);if(!c||!p||!Number.isInteger(n)||n<1||n>p.qty){toast("Quantity must be within current stock","err");renderCart();return;}c.qty=n;renderCart();}
function changeQty(i,d){
  const c=currentCart[i], p=DB.products.find(x=>x.id===c.productId);
  const n=c.qty+d; if(n<=0){currentCart.splice(i,1);renderCart();return;}
  if(p&&n>p.qty){toast('❌ Stock limit','err');return;}
  c.qty=n; renderCart();
}
function removeCart(i){currentCart.splice(i,1);renderCart();}
function addExtra(){
  const label=document.getElementById('extraLabel').value.trim()||'Extra';
  const amt=parseFloat(document.getElementById('extraAmount').value)||0;
  if(amt<=0){toast('Amount daalein','err');return;}
  extraCharges.push({label,amount:amt});
  document.getElementById('extraLabel').value=''; document.getElementById('extraAmount').value='';
  renderCart();
}
function removeExtra(i){extraCharges.splice(i,1);renderCart();}

/* ---------- Hold Bill ---------- */
function holdBill(){
  if(!currentCart.length){toast('Cart khali','err');return;}
  DB.holds.push({id:uid(),date:new Date().toISOString(),items:JSON.parse(JSON.stringify(currentCart)),extras:JSON.parse(JSON.stringify(extraCharges)),customer:document.getElementById('b_customer').value,phone:document.getElementById('b_phone').value});
  currentCart=[]; extraCharges=[];
  document.getElementById('b_customer').value=''; document.getElementById('b_phone').value='';
  saveAll(); renderCart(); renderProductTiles();
  toast('Bill held');
}
function resumeBill(){
  if(!DB.holds.length){toast('No held bills','err');return;}
  let html = '<p style="font-size:11px;font-weight:700;margin-bottom:6px">Select held bill:</p>';
  DB.holds.forEach((h,i)=>{
    const tot = h.items.reduce((s,c)=>s+c.price*c.qty,0);
    html += `<div style="padding:6px;border:1px solid #bcd;border-radius:5px;margin-bottom:4px;font-size:11px;font-weight:700"><b>${esc(h.customer||'Walk-in')}</b> - ${h.items.length} items - ${fmt(tot)} <button class="btn small" onclick="restoreHold(${i})" style="margin-left:6px">Resume</button> <button class="btn small warn" onclick="deleteHold(${i})">✖</button></div>`;
  });
  showModal('Held Bills', html);
}
function restoreHold(i){
  const h=DB.holds[i];
  currentCart=JSON.parse(JSON.stringify(h.items));
  extraCharges=JSON.parse(JSON.stringify(h.extras||[]));
  document.getElementById('b_customer').value=h.customer||'';
  document.getElementById('b_phone').value=h.phone||'';
  DB.holds.splice(i,1); saveAll(); closeModal(); renderCart();
  toast('Bill resumed');
}
function deleteHold(i){DB.holds.splice(i,1);saveAll();closeModal();toast('Hold deleted');}

/* ---------- Finalize Sale ---------- */
function finalizeSale(){
  if(!currentCart.length){toast('Cart khali','err');return;}
  for(const c of currentCart){const p=DB.products.find(x=>x.id===c.productId);if(!p||!Number.isInteger(c.qty)||c.qty<=0||c.qty>p.qty||!Number.isFinite(c.price)||c.price<=0){toast(`Check stock and price: ${c.name}`,'err');return;}}
  const sub=currentCart.reduce((s,c)=>s+c.price*c.qty,0);
  const extraTotal=extraCharges.reduce((s,e)=>s+e.amount,0);
  const discPct=parseFloat(document.getElementById('cartDiscountPct').value)||0;
  const discFlat=parseFloat(document.getElementById('cartDiscount').value)||0;
  const taxPct=parseFloat(document.getElementById('cartTaxPct').value)||0;
  const discAmount=discFlat+(sub*discPct/100);
  const afterDisc=Math.max(0,sub-discAmount);
  const taxAmount=afterDisc*taxPct/100;
  const grand=afterDisc+extraTotal+taxAmount;
  const received=parseFloat(document.getElementById('cartReceived').value)||0;
  const customer=document.getElementById('b_customer').value.trim()||'Walk-in Customer';
  const phone=document.getElementById('b_phone').value.trim();
  const doctor=document.getElementById('b_doctor').value.trim();
  if([discPct,discFlat,taxPct,received].some(x=>!validMoney(x))||discPct>100||discAmount>sub||taxPct>100){toast('Check discount, tax and received values','err');return;}
  if(received<grand&&customer==='Walk-in Customer'){toast('Enter customer name for credit sale','err');return;}
  const balance=Math.max(0,grand-received);
  const change=Math.max(0,received-grand);

  DB.settings.lastReceiptNo++;
  const receiptNo='SW-'+DB.settings.lastReceiptNo;
  const sale={id:uid(),receiptNo,date:new Date().toISOString(),customer,phone,doctor,items:JSON.parse(JSON.stringify(currentCart)),extraCharges:JSON.parse(JSON.stringify(extraCharges)),subtotal:sub,extraTotal,discount:discAmount,discountPct:discPct,taxPct,taxAmount,total:grand,received,balance,change,status:balance>0?'credit':'paid'};
  sale.items.forEach(it=>{const p=DB.products.find(x=>x.id===it.productId);if(p)p.qty=Math.max(0,(p.qty||0)-it.qty);});
  DB.sales.push(sale);
  if(customer!=='Walk-in Customer'){
    let c=DB.customers.find(x=>x.name.toLowerCase()===customer.toLowerCase());
    if(!c){c={id:uid(),name:customer,phone,totalBilled:0,totalPaid:0};DB.customers.push(c);}
    c.totalBilled+=grand; c.totalPaid+=Math.min(received,grand);
    if(!c.phone&&phone)c.phone=phone;
  }
  saveAll();
  showReceipt(sale);
  currentCart=[]; extraCharges=[];
  document.getElementById('cartDiscount').value=0;
  document.getElementById('cartDiscountPct').value=0;
  document.getElementById('cartTaxPct').value=0;
  document.getElementById('cartReceived').value=0;
  document.getElementById('b_customer').value='';document.getElementById('b_phone').value='';document.getElementById('b_doctor').value='';
  renderCart(); renderProductTiles(); renderDashboard();
  toast('✅ Sale '+receiptNo);
}

/* ---------- Receipt ---------- */
function showReceipt(sale){
  const size = DB.settings.receiptSize||'80';
  let width = size==='58'?'240px':size==='A4'?'600px':'280px';
  const itemsRows=sale.items.map(it=>`<tr><td style="width:60%">${esc(it.name)}</td><td style="text-align:center">${it.qty}</td><td style="text-align:right">${fmt(it.price*it.qty)}</td></tr>`).join('');
  const extraRows=(sale.extraCharges||[]).map(e=>`<div><span>${esc(e.label)}</span><span>+${fmt(e.amount)}</span></div>`).join('');
  const qrData=`SW|${sale.receiptNo}|${sale.total.toFixed(2)}`;
  const logoHtml = DB.settings.logo?`<img src="${DB.settings.logo}" class="logo">`:'';

  document.getElementById('modalTitle').textContent='🧾 Receipt';
  document.getElementById('modalBody').innerHTML=`
    <div style="display:flex;gap:5px;justify-content:flex-end;margin-bottom:6px;flex-wrap:wrap">
      <button class="btn small" onclick="printReceipt()">🖨️ Print</button>
      <button class="btn small purple" onclick="sendReceiptWA('${sale.id}')">📱 WA</button>
      <button class="btn small warn" onclick="closeModal()">✖</button>
    </div>
    <div class="receipt" id="receiptPrint" style="max-width:${width}">
      ${logoHtml}
      <h2>${esc(DB.settings.storeName)}</h2>
      <div class="small">${esc(DB.settings.address)}<br>${esc(DB.settings.phone)}</div>
      <hr>
      <div class="meta-line"><b>Receipt:</b> ${sale.receiptNo} <b>Date:</b> ${new Date(sale.date).toLocaleString('en-GB',{day:'2-digit',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'})}</div>
      <div class="meta-line"><b>Customer:</b> ${esc(sale.customer)}${sale.phone?' • '+esc(sale.phone):''}</div>
      ${sale.doctor?`<div class="meta-line"><b>Order reference:</b> ${esc(sale.doctor)}</div>`:''}
      <hr>
      <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Amt</th></tr></thead><tbody>${itemsRows}</tbody></table>
      <hr>
      <div class="totals">
        <div><span>Subtotal</span><span>${fmt(sale.subtotal)}</span></div>
        ${extraRows}
        ${sale.discount>0?`<div><span>Discount</span><span>-${fmt(sale.discount)}</span></div>`:''}
        ${sale.taxAmount>0?`<div><span>Tax (${sale.taxPct}%)</span><span>+${fmt(sale.taxAmount)}</span></div>`:''}
        <div class="grand"><span>TOTAL</span><span>${fmt(sale.total)}</span></div>
        <div><span>Received</span><span>${fmt(sale.received)}</span></div>
        <div><span>Change</span><span>${fmt(sale.change)}</span></div>
        ${sale.balance>0?`<div class="balance-due"><span>BALANCE DUE</span><span>${fmt(sale.balance)}</span></div>`:''}
      </div>
      <hr>
      <div class="thanks">Thank you for your business!</div>
      <div class="center" style="margin-top:3px"><div id="receiptQR"></div></div>
    </div>`;
  document.getElementById('modal').classList.add('show');
  setTimeout(()=>{const q=document.getElementById('receiptQR');if(q&&window.QRCode)new QRCode(q,{text:qrData,width:60,height:60});},60);
}
function printReceipt(){
  const content=document.getElementById('receiptPrint').innerHTML;
  const size=DB.settings.receiptSize||'80';
  const maxW=size==='58'?'200mm':size==='A4'?'180mm':'72mm';
  const w=window.open('','_blank');
  w.document.write(`<html><head><title>Receipt</title><style>
    *{color:#000!important;background:#fff!important;margin:0;padding:0}
    body{font-family:'Courier New',monospace;font-size:11px;padding:6px;max-width:${maxW};margin:auto;font-weight:900;line-height:1.22}
    h2{text-align:center;font-size:${size==='A4'?'18px':'14px'};font-weight:900;margin-bottom:2px}
    .center{text-align:center;font-weight:900}.small{font-size:9px;text-align:center;font-weight:900;line-height:1.25}
    .meta-line{font-size:9px;font-weight:900;line-height:1.3}
    hr{border:none;border-top:1px dashed #000;margin:3px 0}
    table{width:100%;border-collapse:collapse;font-weight:900}
    th,td{padding:1px 2px;font-size:9.5px;border:none;font-weight:900}
    th{font-size:9px;border-bottom:1px solid #000}
    .totals div{display:flex;justify-content:space-between;font-weight:900;font-size:10.5px;padding:1px 0}
    .grand{font-weight:900;border-top:2px solid #000;border-bottom:2px solid #000;padding:2.5px 0;font-size:11.5px;margin:2px 0}
    .balance-due{font-weight:900;border:2px solid #000;padding:3px;margin-top:3px;font-size:10.5px;display:flex;justify-content:space-between}
    .thanks{font-size:9.5px;font-weight:900;text-align:center;margin-top:2px}
    .logo{max-width:50px;display:block;margin:0 auto 3px}
  </style><\/head><body>${content}<\/body><\/html>`);
  w.document.close(); setTimeout(()=>w.print(),350);
}
function sendReceiptWA(saleId){
  const s=DB.sales.find(x=>x.id===saleId); if(!s){toast('Not found','err');return;}
  let msg=`*${DB.settings.storeName}*\nReceipt: ${s.receiptNo}\nDate: ${new Date(s.date).toLocaleString()}\nCustomer: ${s.customer}\n\n`;
  s.items.forEach(it=>{msg+=`${it.name} x${it.qty} = ${fmt(it.price*it.qty)}\n`;});
  if(s.extraCharges?.length)s.extraCharges.forEach(e=>{msg+=`${e.label}: +${fmt(e.amount)}\n`;});
  msg+=`\nSubtotal: ${fmt(s.subtotal)}\n`;
  if(s.discount>0)msg+=`Discount: -${fmt(s.discount)}\n`;
  if(s.taxAmount>0)msg+=`Tax: +${fmt(s.taxAmount)}\n`;
  msg+=`*TOTAL: ${fmt(s.total)}*\nReceived: ${fmt(s.received)}\nChange: ${fmt(s.change)}`;
  if(s.balance>0)msg+=`\n*Balance: ${fmt(s.balance)}*`;
  msg+=`\n\nThank you!`;
  const phone=(s.phone||'').replace(/\D/g,'');
  window.open(phone?`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`:`https://wa.me/?text=${encodeURIComponent(msg)}`,'_blank');
}

/* ---------- Purchases ---------- */
function renderPurchaseSelectors(){
  const sel=document.getElementById('pur_supplier');
  if(sel) sel.innerHTML='<option value="">-- Select --</option>'+DB.suppliers.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
  const psel=document.getElementById('pur_prod');
  if(psel) psel.innerHTML='<option value="">-- Select --</option>'+DB.products.map(p=>`<option value="${p.id}">${esc(p.name)} (stock ${p.qty})</option>`).join('');
  const dt=document.getElementById('pur_date'); if(dt)dt.value=dt.value||today();
}
function addPurchaseItem(){
  const id=document.getElementById('pur_prod').value;
  const qty=Number(document.getElementById('pur_qty').value);
  const cost=parseFloat(document.getElementById('pur_cost').value)||0;
  const exp=document.getElementById('pur_expiry').value;
  if(!id){toast('Select product','err');return;}
  if(!Number.isInteger(qty)||qty<=0||!validMoney(cost)||cost<=0){toast('Valid whole pack quantity and cost required','err');return;}
  const p=DB.products.find(x=>x.id===id);
  purchaseItems.push({productId:id,name:p.name,qty,cost,expiry:exp});
  renderPurchaseItems();
  document.getElementById('pur_qty').value=1;
  document.getElementById('pur_cost').value='';
}
function renderPurchaseItems(){
  document.querySelector('#purchaseItemsTable tbody').innerHTML=purchaseItems.map((it,i)=>`<tr><td>${i+1}</td><td>${esc(it.name)}</td><td>${it.qty}</td><td>${fmt(it.cost)}</td><td>${fmt(it.qty*it.cost)}</td><td><button class="btn small warn" onclick="purchaseItems.splice(${i},1);renderPurchaseItems()">✖</button></td></tr>`).join('')||'<tr><td colspan="6" style="text-align:center;color:#999;padding:8px">No items</td></tr>';
  document.getElementById('pur_total').textContent=fmt(purchaseItems.reduce((s,x)=>s+x.qty*x.cost,0));
}
function savePurchase(){
  if(!purchaseItems.length){toast('No items','err');return;}
  const supId=document.getElementById('pur_supplier').value;
  if(!supId){toast('Select supplier','err');return;}
  const sup=DB.suppliers.find(s=>s.id===supId);
  const total=purchaseItems.reduce((s,x)=>s+x.qty*x.cost,0);
  const paid=parseFloat(document.getElementById('pur_paid').value)||0;
  if(!sup||!validMoney(paid)||paid>total||purchaseItems.some(it=>!DB.products.some(p=>p.id===it.productId))){toast("Check supplier, items and payment","err");return;}
  const purchase={
    id:uid(),
    date:document.getElementById('pur_date').value||today(),
    supplierId:supId, supplierName:sup.name,
    invoice:document.getElementById('pur_invoice').value.trim(),
    items:JSON.parse(JSON.stringify(purchaseItems)),
    total, paid, balance:Math.max(0,total-paid)
  };
  purchase.items.forEach(it=>{
    const p=DB.products.find(x=>x.id===it.productId);
    if(p){ const old=Number(p.qty)||0;p.cost=round4((old*(Number(p.cost)||0)+it.qty*it.cost)/(old+it.qty));p.qty=old+it.qty;if(it.expiry)p.expiry=it.expiry; }
  });
  DB.purchases.push(purchase);
  saveAll();
  purchaseItems=[];
  document.getElementById('pur_invoice').value='';
  document.getElementById('pur_paid').value='0';
  renderPurchaseItems(); renderPurchaseHistory(); renderProducts(); renderDashboard();
  toast('✅ Purchase saved');
}
function renderPurchaseHistory(){
  document.querySelector('#purchaseHistoryTable tbody').innerHTML=DB.purchases.slice().reverse().map(p=>`<tr><td>${p.date}</td><td>${esc(p.supplierName)}</td><td>${esc(p.invoice||'—')}</td><td>${fmt(p.total)}</td><td>${fmt(p.paid)}</td><td>${p.balance>0?`<b style="color:#c00">${fmt(p.balance)}</b>`:'—'}</td></tr>`).join('')||'<tr><td colspan="6" style="text-align:center;color:#999;padding:8px">No purchases</td></tr>';
}

/* ---------- Suppliers ---------- */
function renderSupplierSelect(){
  const sel=document.getElementById('pur_supplier');
  if(sel)sel.innerHTML='<option value="">-- Select --</option>'+DB.suppliers.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
}
function addSupplier(){
  const name=document.getElementById('sup_name').value.trim();
  if(!name){toast('Name required','err');return;}
  DB.suppliers.push({id:uid(),name,phone:document.getElementById('sup_phone').value.trim(),address:document.getElementById('sup_address').value.trim()});
  saveAll();
  document.getElementById('sup_name').value='';document.getElementById('sup_phone').value='';document.getElementById('sup_address').value='';
  renderSuppliers(); renderSupplierSelect(); toast('Added');
}
function renderSuppliers(){
  const map={};
  allPurchases().forEach(p=>{ if(!map[p.supplierId])map[p.supplierId]={total:0,paid:0}; map[p.supplierId].total+=p.total; map[p.supplierId].paid+=p.paid; });
  document.querySelector('#suppliersTable tbody').innerHTML=DB.suppliers.map(s=>{
    const m=map[s.id]||{total:0,paid:0};
    return `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.phone||'—')}</td><td>${fmt(m.total)}</td><td>${fmt(m.paid)}</td><td>${fmt(m.total-m.paid)}</td><td><button class="btn small warn" onclick="deleteSupplier('${s.id}')">🗑️</button></td></tr>`;
  }).join('')||'<tr><td colspan="6" style="text-align:center;color:#999;padding:8px">No suppliers</td></tr>';
}
function deleteSupplier(id){ if(allPurchases().some(p=>p.supplierId===id)){toast('Supplier has purchase history','err');return;} if(!confirm('Delete?'))return; DB.suppliers=DB.suppliers.filter(x=>x.id!==id);saveAll();renderSuppliers();renderSupplierSelect(); }

/* ---------- Sales ---------- */
function renderSales(){
  const from=document.getElementById('sh_from').value, to=document.getElementById('sh_to').value;
  let list=DB.sales.slice().reverse();
  if(from)list=list.filter(s=>localDay(s.date)>=from);
  if(to)list=list.filter(s=>localDay(s.date)<=to);
  document.querySelector('#salesTable tbody').innerHTML=list.map(s=>`<tr><td>${s.receiptNo}</td><td>${new Date(s.date).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</td><td>${esc(s.customer)}</td><td>${fmt(s.total)}</td><td>${fmt(s.received)}</td><td>${s.balance>0?`<b style="color:#c00">${fmt(s.balance)}</b>`:'—'}</td><td>${s.status==='paid'?'<span class="badge bg-ok">Paid</span>':'<span class="badge bg-warn">Credit</span>'}</td><td><button class="btn small alt" onclick="showReceipt(DB.sales.find(x=>x.id==='${s.id}'))">👁️</button><button class="btn small" onclick="sendReceiptWA('${s.id}')">📱</button></td></tr>`).join('')||'<tr><td colspan="8" style="text-align:center;color:#999;padding:8px">No sales</td></tr>';
}
function exportSalesExcel(){
  const rows=DB.sales.map(s=>({Receipt:s.receiptNo,Date:new Date(s.date).toLocaleString(),Customer:s.customer,Phone:s.phone,OrderReference:s.doctor||'',Total:s.total,Received:s.received,Balance:s.balance,Status:s.status}));
  downloadXLSX(rows,'sales');
}

/* ---------- Returns ---------- */
function loadSaleForReturn(){
  const rn=document.getElementById('ret_receipt').value.trim();
  const s=DB.sales.find(x=>x.receiptNo===rn);
  if(!s){toast('Receipt not found','err');document.getElementById('returnSaleInfo').innerHTML='';return;}
  document.getElementById('returnSaleInfo').innerHTML=`✅ <b>${s.receiptNo}</b> - ${esc(s.customer)} - ${fmt(s.total)} on ${new Date(s.date).toLocaleDateString()}`;
  returnItems=s.items.map(it=>({productId:it.productId,name:it.name,soldQty:it.qty,returnQty:0,price:it.price,maxQty:Math.max(0,it.qty-DB.returns.filter(r=>r.receiptNo===s.receiptNo).flatMap(r=>r.items).filter(i=>i.productId===it.productId).reduce((sum,i)=>sum+i.returnQty,0))}));
  document.querySelector('#returnItemsTable tbody').innerHTML=returnItems.map((it,i)=>`<tr><td>${esc(it.name)}</td><td>${it.soldQty}</td><td><input type="number" min="0" max="${it.maxQty}" value="0" style="width:50px;padding:2px;font-weight:700" onchange="returnItems[${i}].returnQty=Math.min(${it.maxQty},Math.max(0,parseInt(this.value)||0));this.value=returnItems[${i}].returnQty;updateReturnTotal()"></td><td>${fmt(it.price)}</td><td>${fmt(it.price*it.returnQty)}</td></tr>`).join('');
  updateReturnTotal();
  window._returnSale = s;
}
function updateReturnTotal(){
  const t=returnItems.reduce((s,i)=>s+i.price*i.returnQty,0);
  document.getElementById('ret_total').textContent=fmt(t);
}
function processReturn(){
  const s=window._returnSale; if(!s){toast('Load receipt first','err');return;}
  const toReturn=returnItems.filter(i=>i.returnQty>0);
  if(!toReturn.length){toast('No items to return','err');return;}
  if(toReturn.some(i=>i.returnQty>i.maxQty||!DB.products.some(p=>p.id===i.productId))){toast('Return exceeds available quantity','err');return;}
  if(s.balance>0||s.discount>0||s.taxAmount>0){toast('Credit/discount/tax returns require manual accounting; automatic cash refund unavailable.','err');return;}
  const refund=toReturn.reduce((s,i)=>s+i.price*i.returnQty,0);
  if(!confirm(`Refund ${fmt(refund)}?`))return;
  toReturn.forEach(it=>{const p=DB.products.find(x=>x.id===it.productId);if(p)p.qty=(p.qty||0)+it.returnQty;});
  DB.returns.push({id:uid(),date:new Date().toISOString(),receiptNo:s.receiptNo,customer:s.customer,items:JSON.parse(JSON.stringify(toReturn)),refund});
  saveAll();
  renderReturnHistory(); renderProducts(); renderDashboard();
  document.getElementById('ret_receipt').value=''; document.getElementById('returnSaleInfo').innerHTML='';
  document.querySelector('#returnItemsTable tbody').innerHTML=''; document.getElementById('ret_total').textContent='Rs 0';
  returnItems=[]; window._returnSale=null;
  toast('✅ Return processed');
}
function renderReturnHistory(){
  document.querySelector('#returnsHistoryTable tbody').innerHTML=DB.returns.slice().reverse().map(r=>`<tr><td>${new Date(r.date).toLocaleDateString()}</td><td>${r.receiptNo}</td><td>${esc(r.customer)}</td><td>${fmt(r.refund)}</td></tr>`).join('')||'<tr><td colspan="4" style="text-align:center;color:#999;padding:8px">No returns</td></tr>';
}

/* ---------- Customers ---------- */
function renderCustomers(){
  const q=(document.getElementById('custSearch').value||'').toLowerCase();
  const map={};
  DB.sales.forEach(s=>{if(s.customer!=='Walk-in Customer'){const k=s.customer.toLowerCase();if(!map[k])map[k]={name:s.customer,phone:s.phone,billed:0,paid:0};map[k].billed+=s.total;map[k].paid+=Math.min(s.received,s.total);}});
  const arr=DB.arrears_payments.reduce((m,a)=>{m[a.customer.toLowerCase()]=(m[a.customer.toLowerCase()]||0)+a.amount;return m;},{});
  const list=Object.values(map).filter(c=>!q||c.name.toLowerCase().includes(q));
  document.querySelector('#custTable tbody').innerHTML=list.map(c=>{
    const paidExtra=arr[c.name.toLowerCase()]||0;
    const arrAmt=Math.max(0,c.billed-c.paid-paidExtra);
    return `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone||'—')}</td><td>${fmt(c.billed)}</td><td>${fmt(c.paid+paidExtra)}</td><td>${arrAmt>0?`<b style="color:#c00">${fmt(arrAmt)}</b>`:'<span class="badge bg-ok">Clear</span>'}</td><td><button class="btn small purple" onclick="sendArrearsWA('${encodeURIComponent(c.name)}','${encodeURIComponent(c.phone||'')}',${arrAmt})">📱 WA</button></td></tr>`;
  }).join('')||'<tr><td colspan="6" style="text-align:center;color:#999;padding:8px">No customers</td></tr>';
}
function sendArrearsWA(nameEnc,phoneEnc,arr){
  const name=decodeURIComponent(nameEnc),phone=decodeURIComponent(phoneEnc);
  const msg=`*${DB.settings.storeName}*\n\nDear ${name},\n\nOutstanding arrears: *${fmt(arr)}*\n\nPlease clear.\n\nThank you`;
  window.open(phone?`https://wa.me/${phone.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`:`https://wa.me/?text=${encodeURIComponent(msg)}`,'_blank');
}
function exportCustomersExcel(){
  const map={};
  DB.sales.forEach(s=>{if(s.customer!=='Walk-in Customer'){const k=s.customer;if(!map[k])map[k]={Name:s.customer,Phone:s.phone,Billed:0,Paid:0};map[k].Billed+=s.total;map[k].Paid+=Math.min(s.received,s.total);}});
  const arr=DB.arrears_payments.reduce((m,a)=>{m[a.customer]=(m[a.customer]||0)+a.amount;return m;},{});
  downloadXLSX(Object.values(map).map(c=>({...c,Paid:c.Paid+(arr[c.Name]||0),Arrears:Math.max(0,c.Billed-c.Paid-(arr[c.Name]||0))})),'customers');
}

/* ---------- Arrears Recovery ---------- */
function renderArrearsSelect(){
  const sel=document.getElementById('arr_customer');
  const customers={};
  DB.sales.forEach(s=>{if(s.customer!=='Walk-in Customer'){const k=s.customer.toLowerCase();if(!customers[k])customers[k]={name:s.customer,billed:0,paid:0};customers[k].billed+=s.total;customers[k].paid+=Math.min(s.received,s.total);}});
  const arr=DB.arrears_payments.reduce((m,a)=>{m[a.customer.toLowerCase()]=(m[a.customer.toLowerCase()]||0)+a.amount;return m;},{});
  const list=Object.values(customers).filter(c=>c.billed-c.paid-(arr[c.name.toLowerCase()]||0)>0);
  sel.innerHTML='<option value="">-- Select --</option>'+list.map(c=>`<option value="${esc(c.name)}">${esc(c.name)} - ${fmt(c.billed-c.paid-(arr[c.name.toLowerCase()]||0))}</option>`).join('');
}
function receiveArrears(){
  const cust=document.getElementById('arr_customer').value;
  const amt=parseFloat(document.getElementById('arr_amount').value)||0;
  if(!cust||amt<=0){toast('Select customer and amount','err');return;}
  DB.arrears_payments.push({id:uid(),date:new Date().toISOString(),customer:cust,amount:amt,note:document.getElementById('arr_note').value.trim()});
  saveAll();
  document.getElementById('arr_amount').value='';document.getElementById('arr_note').value='';
  renderArrearsSelect(); renderArrearsHistory(); renderCustomers();
  toast('✅ Received '+fmt(amt));
}
function renderArrearsHistory(){
  document.querySelector('#arrHistoryTable tbody').innerHTML=DB.arrears_payments.slice().reverse().map(a=>`<tr><td>${new Date(a.date).toLocaleString()}</td><td>${esc(a.customer)}</td><td>${fmt(a.amount)}</td><td>${esc(a.note||'—')}</td></tr>`).join('')||'<tr><td colspan="4" style="text-align:center;color:#999;padding:8px">No payments</td></tr>';
}

/* ---------- Expiry / Low Stock ---------- */
function renderExpiry(){
  const days=parseInt(document.getElementById('exp_days').value)||90;
  const list=DB.products.filter(p=>p.expiry&&daysUntil(p.expiry)<=days).sort((a,b)=>new Date(a.expiry)-new Date(b.expiry));
  document.getElementById('expiryList').innerHTML=`<table><thead><tr><th>Product</th><th>Batch</th><th>Expiry</th><th>Days</th><th>Stock</th></tr></thead><tbody>${list.map(p=>{const d=daysUntil(p.expiry);const cls=d<0?'bg-danger':d<=30?'bg-warn':'bg-ok';return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.batch||'—')}</td><td>${p.expiry}</td><td>${d}</td><td>${p.qty}</td><td><span class="badge ${cls}">${d<0?'Expired':d+'d'}</span></td></tr>`;}).join('')||'<tr><td colspan="6" style="text-align:center;color:#999;padding:8px">None</td></tr>'}</tbody></table>`;
}
function renderLowStock(){
  const th=parseInt(document.getElementById('low_threshold').value)||10;
  const list=DB.products.filter(p=>(p.qty||0)<=th).sort((a,b)=>a.qty-b.qty);
  document.getElementById('lowstockList').innerHTML=`<table><thead><tr><th>Product</th><th>Stock</th><th>Group</th><th>Action</th></tr></thead><tbody>${list.map(p=>`<tr><td><b>${esc(p.name)}</b></td><td><span class="badge ${p.qty<=0?'bg-danger':'bg-warn'}">${p.qty}</span></td><td>${esc(p.group||'')}</td><td><button class="btn small alt" onclick="editProduct('${p.id}')">📦 Restock</button></td></tr>`).join('')||'<tr><td colspan="4" style="text-align:center;color:#999;padding:8px">All good!</td></tr>'}</tbody></table>`;
}

/* ---------- Dashboard ---------- */
function renderDashboard(){
  factoryDashboard();
  const tp=DB.products.length, ts=DB.products.reduce((s,p)=>s+(p.qty||0),0);
  const cost=DB.products.reduce((s,p)=>s+((Number(p.cost)||0)*p.qty),0);
  const sv=DB.sales.reduce((s,x)=>s+x.total,0);
  const arr=DB.sales.reduce((s,x)=>s+Math.max(0,x.total-x.received),0)-DB.arrears_payments.reduce((s,a)=>s+a.amount,0);
  const tdy=DB.sales.filter(s=>localDay(s.date)===today()).reduce((s,x)=>s+x.total,0);
  const tcount=DB.sales.filter(s=>localDay(s.date)===today()).length;
  const exp=DB.products.filter(p=>p.expiry&&daysUntil(p.expiry)<0).length;
  const low=DB.products.filter(p=>(p.qty||0)<=10).length;
  const el=document.getElementById('dashStats');
  if(el) el.innerHTML=`
    <div class="stat-box"><div>Finished SKUs</div><div class="num">${tp}</div></div>
    <div class="stat-box blue"><div>Finished packs</div><div class="num">${ts}</div></div>
    <div class="stat-box gold"><div>Finished stock value</div><div class="num">${fmt(cost)}</div></div>
    <div class="stat-box"><div>Today</div><div class="num">${fmt(tdy)}</div><div style="font-size:10px">${tcount} bills</div></div>
    <div class="stat-box blue"><div>Total Sales</div><div class="num">${fmt(sv)}</div></div>
    <div class="stat-box red"><div>Arrears</div><div class="num">${fmt(arr)}</div></div>
    <div class="stat-box gold"><div>Expired</div><div class="num">${exp}</div></div>
    <div class="stat-box red"><div>Low Stock</div><div class="num">${low}</div></div>`;
  const expList=DB.products.filter(p=>p.expiry&&daysUntil(p.expiry)<=90).sort((a,b)=>new Date(a.expiry)-new Date(b.expiry)).slice(0,8);
  const dEl=document.getElementById('dashExpiry');
  if(dEl) dEl.innerHTML=expList.length?`<table><thead><tr><th>Product</th><th>Expiry</th><th>Days</th></tr></thead><tbody>${expList.map(p=>{const d=daysUntil(p.expiry);const cls=d<0?'bg-danger':d<=30?'bg-warn':'bg-ok';return `<tr><td>${esc(p.name)}</td><td>${p.expiry}</td><td><span class="badge ${cls}">${d<0?'Expired':d+'d'}</span></td></tr>`;}).join('')}</tbody></table>`:'<p style="color:#999;font-weight:700;font-size:11px">No expiring items</p>';
}

/* ---------- Reports ---------- */
function switchReport(type,btn){
  currentReportType=type;
  document.querySelectorAll('#reports .tabs button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); generateReport();
}
function generateReport(){
  const from=document.getElementById('rep_from').value, to=document.getElementById('rep_to').value;
  const el=document.getElementById('reportResult');
  if(currentReportType==='sales'){
    let list=DB.sales.slice(); if(from)list=list.filter(s=>localDay(s.date)>=from); if(to)list=list.filter(s=>localDay(s.date)<=to);
    const t=list.reduce((s,x)=>s+x.total,0), p=list.reduce((s,x)=>s+Math.min(x.received,x.total),0);
    lastReportData=list.map(s=>({Receipt:s.receiptNo,Date:new Date(s.date).toLocaleString(),Customer:s.customer,Total:s.total,Received:s.received,Balance:s.balance}));
    el.innerHTML=`<div class="stats-grid"><div class="stat-box"><div>Count</div><div class="num">${list.length}</div></div><div class="stat-box blue"><div>Total</div><div class="num">${fmt(t)}</div></div><div class="stat-box gold"><div>Received</div><div class="num">${fmt(p)}</div></div><div class="stat-box red"><div>Outstanding</div><div class="num">${fmt(t-p)}</div></div></div><div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Receipt</th><th>Date</th><th>Customer</th><th>Total</th><th>Received</th><th>Balance</th></tr></thead><tbody>${list.map(s=>`<tr><td>${s.receiptNo}</td><td>${new Date(s.date).toLocaleDateString()}</td><td>${esc(s.customer)}</td><td>${fmt(s.total)}</td><td>${fmt(s.received)}</td><td>${fmt(s.balance)}</td></tr>`).join('')}</tbody></table></div>`;
  } else if(currentReportType==='stock'){
    const list=DB.products; const cv=list.reduce((s,p)=>s+((Number(p.cost)||0)*p.qty),0); const sv=list.reduce((s,p)=>s+(p.price*p.qty),0);
    lastReportData=list.map(p=>({Name:p.name,Group:p.group,Price:p.price,Stock:p.qty,Expiry:p.expiry||''}));
    el.innerHTML=`<div class="stats-grid"><div class="stat-box"><div>Products</div><div class="num">${list.length}</div></div><div class="stat-box blue"><div>Units</div><div class="num">${list.reduce((s,p)=>s+p.qty,0)}</div></div><div class="stat-box gold"><div>Cost</div><div class="num">${fmt(cv)}</div></div><div class="stat-box red"><div>Sell</div><div class="num">${fmt(sv)}</div></div></div><div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Name</th><th>Group</th><th>Price</th><th>Stock</th></tr></thead><tbody>${list.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.group||'')}</td><td>${fmt(p.price)}</td><td>${p.qty}</td></tr>`).join('')}</tbody></table></div>`;
  } else if(currentReportType==='arrears'){
    const map={};
    DB.sales.forEach(s=>{if(s.customer!=='Walk-in Customer'){const k=s.customer;if(!map[k])map[k]={name:s.customer,phone:s.phone,billed:0,paid:0};map[k].billed+=s.total;map[k].paid+=Math.min(s.received,s.total);}});
    const arr=DB.arrears_payments.reduce((m,a)=>{m[a.customer]=(m[a.customer]||0)+a.amount;return m;},{});
    const list=Object.values(map).map(c=>({...c,paid:c.paid+(arr[c.name]||0)})).filter(c=>c.billed-c.paid>0);
    const total=list.reduce((s,c)=>s+(c.billed-c.paid),0);
    lastReportData=list.map(c=>({Name:c.name,Phone:c.phone,Billed:c.billed,Paid:c.paid,Arrears:c.billed-c.paid}));
    el.innerHTML=`<div class="stats-grid"><div class="stat-box"><div>Customers</div><div class="num">${list.length}</div></div><div class="stat-box red"><div>Arrears</div><div class="num">${fmt(total)}</div></div></div><div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Name</th><th>Phone</th><th>Billed</th><th>Paid</th><th>Arrears</th></tr></thead><tbody>${list.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.phone||'')}</td><td>${fmt(c.billed)}</td><td>${fmt(c.paid)}</td><td><b style="color:#c00">${fmt(c.billed-c.paid)}</b></td></tr>`).join('')}</tbody></table></div>`;
  } else if(currentReportType==='purchases'){
    let list=allPurchases().slice(); if(from)list=list.filter(s=>s.date>=from); if(to)list=list.filter(s=>s.date<=to);
    const t=list.reduce((s,x)=>s+x.total,0), p=list.reduce((s,x)=>s+x.paid,0);
    lastReportData=list.map(s=>({Date:s.date,Supplier:s.supplierName,Invoice:s.invoice,Total:s.total,Paid:s.paid,Balance:s.balance}));
    el.innerHTML=`<div class="stats-grid"><div class="stat-box"><div>Purchases</div><div class="num">${list.length}</div></div><div class="stat-box blue"><div>Total</div><div class="num">${fmt(t)}</div></div><div class="stat-box gold"><div>Paid</div><div class="num">${fmt(p)}</div></div><div class="stat-box red"><div>Balance</div><div class="num">${fmt(t-p)}</div></div></div><div style="overflow:auto;margin-top:8px"><table><thead><tr><th>Date</th><th>Supplier</th><th>Invoice</th><th>Total</th><th>Paid</th><th>Balance</th></tr></thead><tbody>${list.map(s=>`<tr><td>${s.date}</td><td>${esc(s.supplierName)}</td><td>${esc(s.invoice||'')}</td><td>${fmt(s.total)}</td><td>${fmt(s.paid)}</td><td>${fmt(s.balance)}</td></tr>`).join('')}</tbody></table></div>`;
  }
}
function exportReportExcel(){ downloadXLSX(lastReportData,'report_'+currentReportType); }

/* ---------- Daily Closing ---------- */
function renderClosing(){
  document.getElementById('closingDate').textContent=new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'});
  const td=today();
  const sales=DB.sales.filter(s=>localDay(s.date)===td);
  const cash=sales.reduce((s,x)=>s+Math.min(x.received,x.total),0);
  const arri=sales.reduce((s,x)=>s+Math.max(0,x.total-x.received),0);
  const rets=DB.returns.filter(r=>localDay(r.date)===td).reduce((s,r)=>s+r.refund,0);
  const purs=allPurchases().filter(p=>p.date===td).reduce((s,p)=>s+p.paid,0);
  const fx=DB.factoryExpenses.filter(x=>x.date===td).reduce((s,x)=>s+x.amount,0);
  const collection=DB.arrears_payments.filter(x=>localDay(x.date)===td).reduce((s,x)=>s+x.amount,0);
  const net=cash+collection-rets-purs-fx;
  document.getElementById('closingStats').innerHTML=`
    <div class="stat-box"><div>Sales Count</div><div class="num">${sales.length}</div></div>
    <div class="stat-box blue"><div>Cash In</div><div class="num">${fmt(cash+collection)}</div></div>
    <div class="stat-box red"><div>Returns</div><div class="num">${fmt(rets)}</div></div>
    <div class="stat-box gold"><div>Purchase payments</div><div class="num">${fmt(purs)}</div></div><div class="stat-box red"><div>Expenses</div><div class="num">${fmt(fx)}</div></div>
    <div class="stat-box"><div>Net Cash</div><div class="num">${fmt(net)}</div></div>
    <div class="stat-box red"><div>New Arrears</div><div class="num">${fmt(arri)}</div></div>`;
  document.getElementById('closingTable').innerHTML=`
    <tr><td>Cash Sales</td><td>${sales.length}</td><td>${fmt(cash)}</td></tr>
    <tr><td>Returns</td><td>${DB.returns.filter(r=>localDay(r.date)===td).length}</td><td>-${fmt(rets)}</td></tr>
    <tr><td>Purchase payments</td><td>${allPurchases().filter(p=>p.date===td).length}</td><td>-${fmt(purs)}</td></tr>
    <tr><td>Cash expenses</td><td>${DB.factoryExpenses.filter(x=>x.date===td).length}</td><td>-${fmt(fx)}</td></tr>
    <tr><td>Arrears collected</td><td></td><td>${fmt(collection)}</td></tr>
    <tr><td><b>Net Cash</b></td><td></td><td><b>${fmt(net)}</b></td></tr>`;
  renderClosingHistory();
}
function saveDailyClosing(){
  const td=today();
  if(DB.closings.find(c=>c.date===td)){if(!confirm('Aaj ki closing already saved. Update?'))return;}
  const sales=DB.sales.filter(s=>localDay(s.date)===td);
  const cash=sales.reduce((s,x)=>s+Math.min(x.received,x.total),0);
  const rets=DB.returns.filter(r=>localDay(r.date)===td).reduce((s,r)=>s+r.refund,0);
  const purs=allPurchases().filter(p=>p.date===td).reduce((s,p)=>s+p.paid,0);
  const fx=DB.factoryExpenses.filter(x=>x.date===td).reduce((s,x)=>s+x.amount,0);
  const collection=DB.arrears_payments.filter(x=>localDay(x.date)===td).reduce((s,x)=>s+x.amount,0);
  DB.closings=DB.closings.filter(c=>c.date!==td);
  DB.closings.push({id:uid(),date:td,salesCount:sales.length,cash:cash+collection,returns:rets,purchases:purs,expenses:fx,net:cash+collection-rets-purs-fx,closedAt:new Date().toISOString()});
  saveAll(); renderClosing(); toast('✅ Closing saved');
}
function renderClosingHistory(){
  document.querySelector('#closingHistoryTable tbody').innerHTML=DB.closings.slice().reverse().map(c=>`<tr><td>${c.date}</td><td>${c.salesCount}</td><td>${fmt(c.cash)}</td><td>${fmt(c.purchases+c.returns+(c.expenses||0))}</td><td><b>${fmt(c.net)}</b></td></tr>`).join('')||'<tr><td colspan="5" style="text-align:center;color:#999;padding:8px">No closing records</td></tr>';
}

/* ---------- Groups ---------- */
function addGroup(){
  const n=document.getElementById('g_name').value.trim();
  if(!n||DB.groups.includes(n)){toast('Invalid/exists','err');return;}
  DB.groups.push(n);saveAll();document.getElementById('g_name').value='';renderGroups();refreshGroupDatalist();toast('Added');
}
function deleteGroup(name){ if(!confirm('Delete?'))return; DB.groups=DB.groups.filter(g=>g!==name);DB.products.forEach(p=>{if(p.group===name)p.group='Uncategorized';});saveAll();renderGroups();renderProducts(); }
function renderGroups(){
  const counts={}; DB.products.forEach(p=>{counts[p.group||'Uncategorized']=(counts[p.group||'Uncategorized']||0)+1;});
  const all=new Set([...DB.groups,...Object.keys(counts)]);
  document.getElementById('groupsList').innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:5px">${[...all].map(g=>`<div style="background:#e8f5ef;padding:5px 9px;border-radius:5px;display:flex;align-items:center;gap:5px;font-weight:700;font-size:11px"><b>${esc(g)}</b> <span class="badge bg-ok">${counts[g]||0}</span><button class="btn small warn" onclick="deleteGroup('${esc(g).replace(/'/g,"\\'")}')">🗑️</button></div>`).join('')}</div>`;
}
function aiReclassifyAll(){
  if(!confirm('Re-classify?'))return;
  let c=0; DB.products.forEach(p=>{if(!p.groupManual){const g=aiDetectGroup(p.name);if(p.group!==g){p.group=g;c++;}}});
  saveAll();renderProducts();renderDashboard();renderGroups();toast(`${c} re-classified`,'info');
}

/* ---------- Users ---------- */
function addUser(){
  const u=document.getElementById('u_user').value.trim(), p=document.getElementById('u_pass').value, r=document.getElementById('u_role').value;
  if(!u||!p){toast('Username and password','err');return;}
  if(USERS.find(x=>x.username===u)){toast('Username exists','err');return;}
  USERS.push({username:u,password:p,role:r});
  saveAll(); document.getElementById('u_user').value='';document.getElementById('u_pass').value='';renderUsers();toast('User added');
}
function deleteUser(u){ if(u==='admin'){toast('Cannot delete admin','err');return;} if(!confirm('Delete?'))return; USERS=USERS.filter(x=>x.username!==u);saveAll();renderUsers(); }
function renderUsers(){
  document.querySelector('#usersTable tbody').innerHTML=USERS.map(u=>`<tr><td>${esc(u.username)}</td><td><span class="badge bg-info">${u.role}</span></td><td><button class="btn small warn" onclick="deleteUser('${esc(u.username)}')">🗑️</button></td></tr>`).join('');
}

/* ---------- Backup ---------- */
function downloadXLSX(rows,fn){
  if(!window.XLSX){toast('Excel library unavailable. Connect to internet.','err');return;}
  if(!rows?.length){toast('No data','err');return;}
  const ws=XLSX.utils.json_to_sheet(rows),wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Data');
  XLSX.writeFile(wb,`SW_${fn}_${today()}.xlsx`);
  toast('Downloaded');
}
function downloadBackupExcel(){
  if(!window.XLSX){toast('Excel library unavailable. Connect to internet.','err');return;}
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(DB.products.map(p=>({Name:p.name,Barcode:p.barcode||'',Group:p.group,Price:p.price,Cost:p.cost||'',Stock:p.qty,Expiry:p.expiry||'',Batch:p.batch||''}))),'Products');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(DB.sales.map(s=>({Receipt:s.receiptNo,Date:new Date(s.date).toLocaleString(),Customer:s.customer,Total:s.total,Received:s.received,Balance:s.balance,Status:s.status}))),'Sales');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(DB.purchases.map(p=>({Date:p.date,Supplier:p.supplierName,Invoice:p.invoice,Total:p.total,Paid:p.paid,Balance:p.balance}))),'Purchases');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(DB.returns.map(r=>({Date:r.date,Receipt:r.receiptNo,Customer:r.customer,Refund:r.refund}))),'Returns');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(DB.arrears_payments.map(a=>({Date:a.date,Customer:a.customer,Amount:a.amount,Note:a.note}))),'ArrearsPayments');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rawRows()),'Material Stock');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(materialPurchaseRows()),'Material Purchases');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(productionRows()),'Production');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(productionLineRows()),'Consumption');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(expenseRows()),'Factory Expenses');
  XLSX.writeFile(wb,`SW_Full_Backup_${today()}.xlsx`);
  toast('Full backup downloaded');
}
function downloadProductsExcel(){ exportProductsExcel(); }
function downloadSalesExcel(){ exportSalesExcel(); }
function downloadCustomersExcel(){
  const map={};
  DB.sales.forEach(s=>{if(s.customer!=='Walk-in Customer'){const k=s.customer;if(!map[k])map[k]={Name:s.customer,Phone:s.phone,Billed:0,Paid:0};map[k].Billed+=s.total;map[k].Paid+=Math.min(s.received,s.total);}});
  downloadXLSX(Object.values(map),'customers');
}
function restoreData(){
  if(!factoryAuthorized()||SESSION.role!=='owner'){toast('Only the owner can restore a backup','err');return;}
  const f=document.getElementById('restoreFile').files[0];if(!f){toast('Select JSON','err');return;}
  const reader=new FileReader();reader.onload=e=>{try{
    const wrapped=JSON.parse(e.target.result);if(wrapped.format!=='superwhite-factory-v1'||!wrapped.data||!Array.isArray(wrapped.users))throw Error('Select a Super White full JSON backup.');
    const data=wrapped.data,keys=['products','sales','customers','groups','suppliers','purchases','returns','arrears_payments','closings','holds',...rawArrays];
    if(keys.some(k=>!Array.isArray(data[k]))||data.settings?.storeName!=='SUPER WHITE WASHING POWDER'||!wrapped.users.some(u=>u.username==='admin'&&u.role==='owner'))throw Error('Invalid factory backup.');
    if(!confirm('Replace ALL current factory data and local users with this backup?'))return;
    localStorage.setItem(DB_KEY,JSON.stringify(data));localStorage.setItem(USERS_KEY,JSON.stringify(wrapped.users));localStorage.removeItem(SESSION_KEY);
    location.reload();
  }catch(err){toast(err.message||'Invalid backup','err');}};reader.readAsText(f);
}

/* ---------- Barcode Scanner (Camera) ---------- */
let zxingReader = null;
function openScanner(){
  if(!window.ZXing){toast('Scanner library not loaded','err');return;}
  document.getElementById('scannerOverlay').classList.add('show');
  const hints=new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.CODE_128,ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.EAN_8,ZXing.BarcodeFormat.UPC_A,ZXing.BarcodeFormat.CODE_39,ZXing.BarcodeFormat.QR_CODE]);
  zxingReader=new ZXing.BrowserMultiFormatReader(hints);
  zxingReader.decodeFromVideoDevice(null,'scannerVideo',(result,err)=>{
    if(result){
      const code=result.getText();
      closeScanner();
      handleBarcodeSearch(code);
      document.getElementById('billProdSearch').value='';
      renderProductTiles();
    }
  }).catch(e=>{toast('Camera error: '+e.message,'err');closeScanner();});
}
function closeScanner(){
  if(zxingReader){ try{zxingReader.reset();}catch(e){} zxingReader=null; }
  document.getElementById('scannerOverlay').classList.remove('show');
}

/* ---------- Modal ---------- */
function showModal(title,html){ document.getElementById('modalTitle').textContent=title; document.getElementById('modalBody').innerHTML=html; document.getElementById('modal').classList.add('show'); }
function closeModal(){ document.getElementById('modal').classList.remove('show'); }
document.getElementById('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});

/* Production and materials: separate from saleable stock. */
let runLines=[];
const el=id=>document.getElementById(id);
const num=id=>{const v=el(id).value.trim(); return v===''?NaN:Number(v);};
const opt=id=>el(id).value;
const round3=n=>Math.round((n+Number.EPSILON)*1000)/1000;
const round4=n=>Math.round((n+Number.EPSILON)*10000)/10000;
const money=n=>Math.round((n+Number.EPSILON)*100)/100;
const qtyText=n=>Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:3});
const validQty=(n,u,positive=true)=>Number.isFinite(n)&&(positive?n>0:n>=0)&&n<=1e9&&Math.abs(n-round3(n))<1e-8&&(!['pcs','bags','rolls'].includes(u)||Number.isInteger(n));
const validMoney=n=>Number.isFinite(n)&&n>=0&&n<=1e12;
const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=today();
const rawArrays=['materials','materialPurchases','productionRuns','factoryExpenses'];
function normalizeFactory(db){for(const k of rawArrays)if(!Array.isArray(db[k]))db[k]=[];}
function factoryAuthorized(){if(!SESSION||!['owner','manager'].includes(SESSION.role)){toast('Owner or manager required','err');return false;}return true}
function factoryCommit(change){
  if(!factoryAuthorized())return false;
  try {
    const next=JSON.parse(JSON.stringify(DB));normalizeFactory(next);change(next);
    localStorage.setItem(DB_KEY,JSON.stringify(next));DB=next;return true;
  }catch(err){toast(err?.message||'Unable to save data','err');return false;}
}
function emptyRows(n,msg='No records yet'){return '<tr><td colspan="'+n+'" class="empty-cell">'+esc(msg)+'</td></tr>';}
function setOptions(id,items,label,placeholder){const node=el(id);if(!node)return;const before=node.value;node.innerHTML='<option value="">'+esc(placeholder)+'</option>'+items.map(i=>'<option value="'+esc(i.id)+'">'+esc(label(i))+'</option>').join('');if(items.some(i=>i.id===before))node.value=before;}
function refreshFactorySelectors(){
  setOptions('mp_supplier',DB.suppliers,s=>s.name,'Select supplier');
  setOptions('mp_item',DB.materials,m=>m.name+' · '+qtyText(m.qty)+' '+m.unit,'Select material');
  setOptions('run_mat',DB.materials,m=>m.name+' · '+qtyText(m.qty)+' '+m.unit,'Select material');
  setOptions('run_product',DB.products,p=>p.name+(p.batch?' · '+p.batch:'')+' · '+p.qty+' packs','Select finished product');
  for(const id of ['mp_date','run_date','fx_date'])if(!el(id).value)el(id).value=today();
}
function rawRows(){return DB.materials.map(m=>({Name:m.name,Category:m.category,Unit:m.unit,Stock:m.qty,AverageCost:m.cost,StockValue:money(m.qty*m.cost),Reorder:m.reorder}));}
function renderMaterials(){const q=el('mat_search').value.toLowerCase();el('materialTable').querySelector('tbody').innerHTML=DB.materials.filter(m=>m.name.toLowerCase().includes(q)||m.category.toLowerCase().includes(q)).map(m=>`<tr><td><strong>${esc(m.name)}</strong></td><td>${esc(m.category)}</td><td>${qtyText(m.qty)} ${esc(m.unit)}</td><td>${fmt(m.cost)}</td><td>${fmt(m.qty*m.cost)}</td><td><span class="badge ${m.qty<=m.reorder?'bg-warn':'bg-ok'}">${m.qty<=m.reorder?'Low':'In stock'}</span></td></tr>`).join('')||emptyRows(6);}
function addMaterial(){
  const name=opt('mat_name').trim(),category=opt('mat_category'),unit=opt('mat_unit'),qty=num('mat_open'),cost=num('mat_cost'),reorder=num('mat_min');
  if(!name||!validQty(qty,unit,false)||!validMoney(cost)||!validQty(reorder,unit,false)||(qty>0&&cost<=0)){toast('Enter a valid name, quantity and opening cost (for nonzero stock).','err');return;}
  if(factoryCommit(d=>{if(d.materials.some(m=>m.name.toLowerCase()===name.toLowerCase()&&m.unit===unit))throw Error('Material with this name and unit already exists.');d.materials.push({id:uid(),name,category,unit,qty:round3(qty),cost:round4(cost),reorder:round3(reorder),createdAt:new Date().toISOString()});})){
    el('mat_name').value='';for(const x of ['mat_open','mat_cost','mat_min'])el(x).value='0';renderMaterials();refreshFactorySelectors();renderDashboard();toast('Material saved');
  }
}
function materialReceiptPreview(){const m=DB.materials.find(x=>x.id===opt('mp_item'));const q=num('mp_qty')||0,c=num('mp_cost')||0,p=num('mp_paid')||0;el('mp_preview').textContent=(m?'Unit: '+m.unit+' · ':'')+'Total: '+fmt(q*c)+' · Due: '+fmt(Math.max(0,q*c-p));}
function postMaterialReceipt(){
  const id=opt('mp_item'),supplierId=opt('mp_supplier'),date=opt('mp_date'),invoice=opt('mp_invoice').trim(),quantity=num('mp_qty'),unitCost=num('mp_cost'),paid=num('mp_paid');
  const item=DB.materials.find(m=>m.id===id),sup=DB.suppliers.find(s=>s.id===supplierId);
  const total=money(quantity*unitCost);
  if(!item||!sup||!validDate(date)||!validQty(quantity,item.unit)||!validMoney(unitCost)||unitCost<=0||!validMoney(paid)||!validMoney(total)||paid>total){toast('Select material and supplier; enter valid quantities, price, date and payment.','err');return;}
  if(!confirm('Post '+qtyText(quantity)+' '+item.unit+' of '+item.name+' for '+fmt(total)+'?'))return;
  if(factoryCommit(d=>{
    const m=d.materials.find(x=>x.id===id);
    if(invoice&&d.materialPurchases.some(x=>x.supplierId===supplierId&&x.invoice.toLowerCase()===invoice.toLowerCase()&&x.materialId===id))throw Error('This material is already recorded on that invoice.');
    const nextQty=round3(m.qty+quantity);m.cost=round4((m.qty*m.cost+quantity*unitCost)/nextQty);m.qty=nextQty;
    d.materialPurchases.push({id:uid(),materialId:id,materialName:m.name,unit:m.unit,quantity:round3(quantity),unitCost:round4(unitCost),supplierId,supplierName:sup.name,date,invoice,total,paid:money(paid),balance:money(total-paid),postedAt:new Date().toISOString()});
  })){for(const x of ['mp_qty','mp_cost','mp_invoice'])el(x).value='';el('mp_paid').value='0';renderMaterialPurchases();renderMaterials();renderSuppliers();renderDashboard();toast('Material stock received');}
}
function renderMaterialPurchases(){refreshFactorySelectors();materialReceiptPreview();el('materialPurchaseTable').querySelector('tbody').innerHTML=DB.materialPurchases.slice().reverse().map(r=>`<tr><td>${esc(r.date)}<br><small>${esc(r.invoice||'—')}</small></td><td>${esc(r.supplierName)}</td><td>${esc(r.materialName)}</td><td>${qtyText(r.quantity)} ${esc(r.unit)}</td><td>${fmt(r.total)}</td><td>${fmt(r.paid)}</td><td>${fmt(r.balance)}</td></tr>`).join('')||emptyRows(7);}
function exportMaterials(){downloadXLSX(rawRows(),'material_stock');}
function materialPurchaseRows(){return DB.materialPurchases.map(r=>({Date:r.date,Invoice:r.invoice,Supplier:r.supplierName,Material:r.materialName,Unit:r.unit,Qty:r.quantity,UnitCost:r.unitCost,Total:r.total,Paid:r.paid,Balance:r.balance}));}
function exportMaterialPurchases(){downloadXLSX(materialPurchaseRows(),'material_purchases');}
function allPurchases(){return [...DB.purchases,...DB.materialPurchases];}
function addRunMaterial(){const id=opt('run_mat'),q=num('run_qty'),m=DB.materials.find(x=>x.id===id);
  if(!m||!validQty(q,m.unit)){toast('Select material and valid consumed quantity','err');return;}
  const existing=runLines.find(x=>x.id===id),total=round3((existing?.qty||0)+q);
  if(total>m.qty+1e-8){toast('Insufficient material stock','err');return;}
  if(existing)existing.qty=total;else runLines.push({id,qty:round3(q)});
  el('run_qty').value='';renderProductionLines();
}
function renderProductionCost(){const c=runLines.reduce((s,line)=>s+line.qty*(DB.materials.find(m=>m.id===line.id)?.cost||0),0),extra=num('run_overhead')||0,good=num('run_good');el('run_summary').textContent='Materials: '+fmt(c)+' · Batch total: '+fmt(c+extra)+' · Per good pack: '+(good>0?fmt((c+extra)/good):'—');}
function renderProductionLines(){el('runLineTable').querySelector('tbody').innerHTML=runLines.map((line,i)=>{const m=DB.materials.find(x=>x.id===line.id);return `<tr><td>${esc(m?.name||'Missing material')}</td><td>${qtyText(line.qty)} ${esc(m?.unit||'')}</td><td>${fmt(line.qty*(m?.cost||0))}</td><td><button class="btn small warn" onclick="runLines.splice(${i},1);renderProductionLines()">Remove</button></td></tr>`;}).join('')||emptyRows(4,'No materials added');renderProductionCost();}
function postProduction(){
 const productId=opt('run_product'),batch=opt('run_batch').trim(),date=opt('run_date'),good=num('run_good'),rejected=num('run_reject'),overhead=num('run_overhead'),note=opt('run_note').trim();
 const product=DB.products.find(p=>p.id===productId);
 if(!product||!batch||!validDate(date)||!Number.isInteger(good)||good<=0||good>1e9||!Number.isInteger(rejected)||rejected<0||!validMoney(overhead)||!runLines.length){toast('Enter a finished product, unique batch, valid date, output and material consumption.','err');return;}
 if(!confirm('Post batch '+batch+'? This deducts materials and adds '+good+' good packs.'))return;
 if(factoryCommit(d=>{
   if(d.productionRuns.some(r=>r.batch.toLowerCase()===batch.toLowerCase()))throw Error('Batch number already exists.');
   const p=d.products.find(x=>x.id===productId);if(!p)throw Error('Finished product not found.');
   const items=runLines.map(line=>{const m=d.materials.find(x=>x.id===line.id);if(!m||!validQty(line.qty,m.unit)||line.qty>m.qty+1e-8)throw Error('Insufficient stock: '+(m?.name||'material'));if(m.cost<=0)throw Error('Enter an actual cost for '+m.name+' before production.');return {materialId:m.id,name:m.name,unit:m.unit,qty:line.qty,unitCost:m.cost,total:money(line.qty*m.cost)};});
   const materialCost=money(items.reduce((s,i)=>s+i.total,0)),totalCost=money(materialCost+overhead),perPack=round4(totalCost/good);
   if(!validMoney(totalCost)||!validMoney(perPack))throw Error('Invalid production cost.');
   for(const i of items){const m=d.materials.find(x=>x.id===i.materialId);m.qty=round3(m.qty-i.qty);}
   const currentQty=Number(p.qty)||0,nextQty=currentQty+good;
   p.cost=round4((currentQty*(Number(p.cost)||0)+totalCost)/nextQty);p.qty=nextQty;
   d.productionRuns.push({id:uid(),date,batch,productId,productName:p.name,good,rejected,overhead:money(overhead),materialCost,totalCost,perPack,items,note,postedAt:new Date().toISOString(),postedBy:SESSION.username});
 })){runLines=[];for(const x of ['run_batch','run_good','run_note'])el(x).value='';el('run_reject').value='0';el('run_overhead').value='0';renderProduction();renderMaterials();renderProducts();renderDashboard();renderProductTiles();toast('Batch posted; stock updated.');}
}
function renderProduction(){refreshFactorySelectors();renderProductionLines();el('productionTable').querySelector('tbody').innerHTML=DB.productionRuns.slice().reverse().map(r=>`<tr><td><strong>${esc(r.batch)}</strong><br><small>${esc(r.date)}</small></td><td>${esc(r.productName)}</td><td>${qtyText(r.good)}</td><td>${qtyText(r.rejected)}</td><td>${fmt(r.totalCost)}</td><td>${fmt(r.perPack)}</td><td><button class="btn small alt" onclick="showProductionDetail('${r.id}')">View</button></td></tr>`).join('')||emptyRows(7);}
function showProductionDetail(id){const r=DB.productionRuns.find(x=>x.id===id);if(!r)return;showModal('Batch '+r.batch,`<p><b>${esc(r.productName)}</b> — ${esc(r.date)}</p><p>Good packs: ${r.good} · Rejected: ${r.rejected}</p><div class="table-scroll"><table><thead><tr><th>Material</th><th>Consumed</th><th>Cost</th></tr></thead><tbody>${r.items.map(i=>`<tr><td>${esc(i.name)}</td><td>${qtyText(i.qty)} ${esc(i.unit)}</td><td>${fmt(i.total)}</td></tr>`).join('')}</tbody></table></div><p class="factory-total">Total ${fmt(r.totalCost)} · Per pack ${fmt(r.perPack)}</p><p>${esc(r.note||'')}</p>`);}
function productionRows(){return DB.productionRuns.map(r=>({Date:r.date,Batch:r.batch,Product:r.productName,GoodPacks:r.good,RejectedPacks:r.rejected,MaterialCost:r.materialCost,OtherCost:r.overhead,TotalCost:r.totalCost,CostPerGoodPack:r.perPack,Notes:r.note,Operator:r.postedBy}));}
function productionLineRows(){return DB.productionRuns.flatMap(r=>r.items.map(i=>({Date:r.date,Batch:r.batch,Product:r.productName,Material:i.name,Unit:i.unit,Quantity:i.qty,UnitCost:i.unitCost,Total:i.total})));}
function exportProduction(){if(!window.XLSX){toast('Excel library unavailable. Connect to internet.','err');return;}if(!DB.productionRuns.length){toast('No production yet','err');return;}const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(productionRows()),'Production');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(productionLineRows()),'Consumption');XLSX.writeFile(wb,'SW_Production_'+today()+'.xlsx');}
function postFactoryExpense(){const date=opt('fx_date'),category=opt('fx_category'),amount=num('fx_amount'),payee=opt('fx_payee').trim(),note=opt('fx_note').trim();if(!validDate(date)||!validMoney(amount)||amount<=0||!payee){toast('Enter correct date, amount and paid to','err');return;}if(!confirm('Record cash expense '+fmt(amount)+'?'))return;
 if(factoryCommit(d=>d.factoryExpenses.push({id:uid(),date,category,amount:money(amount),payee,note,postedAt:new Date().toISOString()}))){for(const x of ['fx_amount','fx_payee','fx_note'])el(x).value='';renderFactoryExpenses();renderDashboard();toast('Expense saved');}
}
function expenseRows(){return DB.factoryExpenses.map(x=>({Date:x.date,Category:x.category,Payee:x.payee,Amount:x.amount,Reference:x.note}));}
function renderFactoryExpenses(){if(!el('fx_date').value)el('fx_date').value=today();el('expenseTable').querySelector('tbody').innerHTML=DB.factoryExpenses.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.category)}</td><td>${esc(x.payee)}</td><td>${fmt(x.amount)}</td><td>${esc(x.note||'—')}</td></tr>`).join('')||emptyRows(5);}
function exportFactoryExpenses(){downloadXLSX(expenseRows(),'factory_expenses');}
function factoryDashboard(){const sold=DB.productionRuns.filter(r=>r.date===today());el('factoryStats').innerHTML=`<div class="metric"><span>Produced today</span><strong>${qtyText(sold.reduce((s,r)=>s+r.good,0))}</strong><small>good packs · ${sold.length} batches</small></div><div class="metric"><span>Raw stock value</span><strong>${fmt(DB.materials.reduce((s,m)=>s+m.qty*m.cost,0))}</strong><small>${DB.materials.length} materials</small></div><div class="metric"><span>Materials low</span><strong>${DB.materials.filter(m=>m.qty<=m.reorder).length}</strong><small>reorder attention</small></div><div class="metric"><span>Expenses today</span><strong>${fmt(DB.factoryExpenses.filter(x=>x.date===today()).reduce((s,x)=>s+x.amount,0))}</strong><small>cash expenses</small></div>`;}
function downloadJSON(){if(!factoryAuthorized())return;const blob=new Blob([JSON.stringify({format:'superwhite-factory-v1',data:DB,users:USERS},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SW_Full_Backup_'+today()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Backup downloaded');}

/* ---------- Init after login ---------- */
function initAfterLogin(){
  refreshLogo();
  renderDashboard(); refreshGroupDatalist(); renderGroups(); renderUsers();
  document.getElementById('sh_from').value=today(); document.getElementById('sh_to').value=today();
  document.getElementById('rep_from').value=today(); document.getElementById('rep_to').value=today();
  renderProductTiles(); renderCart();
  renderPurchaseSelectors(); renderSupplierSelect(); renderSuppliers();
  renderPurchaseHistory(); renderReturnHistory(); renderArrearsSelect(); renderArrearsHistory();
  refreshFactorySelectors();
  renderClosing();
}

/* ---------- Boot ---------- */
function boot(){
  const fresh=!localStorage.getItem(DB_KEY);
  loadAll();
  lockBrand();
  normalizeFactory(DB);
  if(fresh){DB.products=SAMPLE_ROWS.map(r=>({id:uid(),name:r.Name,barcode:r.Barcode,group:r.Group,price:r.Price,cost:r.Cost,qty:r.Stock,expiry:r.Expiry,batch:r.Batch,groupManual:true,image:null,createdAt:new Date().toISOString()}));saveAll();}
  refreshLogo();
  if(SESSION && USERS.find(u=>u.username===SESSION.username)){
    showApp();
  } else {
    document.getElementById('loginScreen').style.display='flex';
    document.getElementById('sidebar').style.display='none';
    document.getElementById('mainApp').style.display='none';
  }

}
boot();
