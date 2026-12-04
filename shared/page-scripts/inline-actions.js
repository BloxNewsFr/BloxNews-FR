/* JavaScript actions extracted from HTML. No eval or Function constructor. */
(function(){'use strict';
var actions=Object.create(null);
actions["change:1467cfc641768531"]=function(event){
var result=(function(event){
  window.BloxSitePreferences?.changeLanguage(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:26b54dcf812d5706"]=function(event){
var result=(function(event){
  _ncmMsgFileSelected(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:33972f99162ed1e4"]=function(event){
var result=(function(event){
  window.BloxProfile?.saveAlias(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:9fc54fdd64361d94"]=function(event){
var result=(function(event){
  window.BloxProfile?.saveAvatar(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:abe25e63fef6ce66"]=function(event){
var result=(function(event){
  _ncmKindChange()
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:cb4c969f7b4cc2c3"]=function(event){
var result=(function(event){
  _ncmTypeChange()
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:ccac10b1b313c52d"]=function(event){
var result=(function(event){
  window.BloxProfile?.saveCommentSort(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:db42eab3b48cf455"]=function(event){
var result=(function(event){
  _settingsChangePerPage(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:e6be457852b7e716"]=function(event){
var result=(function(event){
  _editImgFileSelected(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:e7cd5cc11737d1ed"]=function(event){
var result=(function(event){
  _ncmFileSelected(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["change:f26a34092fc3c3ba"]=function(event){
var result=(function(event){
  _settingsChangeNewDays(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:01554b7fa6089671"]=function(event){
var result=(function(event){
  _settingsOpenNewCard()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:01fd59c9e0b15967"]=function(event){
var result=(function(event){
  _discordLogout();_settingsRefreshProfile()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:031134380935d32c"]=function(event){
var result=(function(event){
  closeSettings(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:06223d5ef58b83f6"]=function(event){
var result=(function(event){
  _imgNav(-1,event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:065ac36b1ed1b4a6"]=function(event){
var result=(function(event){
  "BulletinCreator.importFromUrl()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:081779e5eabf0121"]=function(event){
var result=(function(event){
  showStatsSection('audience',this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:0b7f487ab87869c9"]=function(event){
var result=(function(event){
  _modalEditDiscard()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:0c4c0fb98e3ec6c6"]=function(event){
var result=(function(event){
  _ncmFormatText('italic')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:0f1e4bee611a98f9"]=function(event){
var result=(function(event){
  closeGroupDrawer()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:111cbdb51bb4d3a3"]=function(event){
var result=(function(event){
  if(event.target===this)closeSearch()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:15060feb950d5db3"]=function(event){
var result=(function(event){
  closeUpdateLinkedPicker(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:164fc4f12ce2fec7"]=function(event){
var result=(function(event){
  toggleDarkMode()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:19f4c6ff2ac8f4a9"]=function(event){
var result=(function(event){
  saveEditInline()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:1a1670e857d75c9b"]=function(event){
var result=(function(event){
  _modalEditTab(this,'desc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:1baac2643703f2b9"]=function(event){
var result=(function(event){
  openAllComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:1f3b7b039b451236"]=function(event){
var result=(function(event){
  _ncmFormatText('underline')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:205b583b7952bcb5"]=function(event){
var result=(function(event){
  fmtWrap('~~')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2186029900fedcf7"]=function(event){
var result=(function(event){
  toggleTextColorPicker(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:219b9245649adf65"]=function(event){
var result=(function(event){
  _deleteBulletinPrompt(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2490f34cc5463d47"]=function(event){
var result=(function(event){
  _imgClose(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:264e322462d2d39b"]=function(event){
var result=(function(event){
  toggleCategory(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:27156b3369afc107"]=function(event){
var result=(function(event){
  _ncmFormatText('bold', 'ncmUpdateFullDesc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2727dfff0b6c077e"]=function(event){
var result=(function(event){
  _settingsToggleIds()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:276e8e6e54234b23"]=function(event){
var result=(function(event){
  openDecryptModal('static-shafi-discord-magnet','Message Shafi Discord - Magnet','')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:28ef99f473fb8eb7"]=function(event){
var result=(function(event){
  _dcmSetFilter('all')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2b8c493fcefebe99"]=function(event){
var result=(function(event){
  window.BloxDiscordStats?.toggleVisitConsent()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2d0fe7acbfbb472e"]=function(event){
var result=(function(event){
  toggleComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2e7a8e44480986e9"]=function(event){
var result=(function(event){
  exitNeoSearch()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2f2f6bd9a69cdcb7"]=function(event){
var result=(function(event){
  _actusCloseAllComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:2f35319af76820c6"]=function(event){
var result=(function(event){
  postComment()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:307acf7b5c8e5019"]=function(event){
var result=(function(event){
  _actusCloseAllComments(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:34402b001731fa0e"]=function(event){
var result=(function(event){
  "executeSearch()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:35b563c53950a88f"]=function(event){
var result=(function(event){
  openDecryptModal('static-shafi-felku-magnet','Message de Shafi - Magnet','')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:3695249774da07e7"]=function(event){
var result=(function(event){
  closeAllComments(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:3cf99531bf46a047"]=function(event){
var result=(function(event){
  openGroupDrawer('oni')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:3fb9c69a6ec1cba8"]=function(event){
var result=(function(event){
  closeStats(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:4157327688c33453"]=function(event){
var result=(function(event){
  _dcmSetFilter('map')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:42dbe3c094adfb36"]=function(event){
var result=(function(event){
  document.getElementById('newCardModal').classList.remove('is-open')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:442790979764acb9"]=function(event){
var result=(function(event){
  if(event.target===this) closeDeleteModal()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:46b513dcbccccaab"]=function(event){
var result=(function(event){
  _dcmSetFilter('gameplay')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:47572c477c551130"]=function(event){
var result=(function(event){
  _mcdTab('theory')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:47ca3c6f0346774d"]=function(event){
var result=(function(event){
  toggleEditMode()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:48dc9dc68ad73542"]=function(event){
var result=(function(event){
  _cmdNewSubmit()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:48f0c3e1a15e818b"]=function(event){
var result=(function(event){
  closeSearch()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:4908bbedba33b47e"]=function(event){
var result=(function(event){
  "BulletinCreator.removeArticle(${i})"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:49d722c16c223b64"]=function(event){
var result=(function(event){
  "openSearch()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:4aea7af118bae4fe"]=function(event){
var result=(function(event){
  document.getElementById('deleteCardModal').classList.remove('is-open')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:4c86d6e043a94f0a"]=function(event){
var result=(function(event){
  "_discordLogin()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:4e623c11e1fa139a"]=function(event){
var result=(function(event){
  openGroupDrawer('celestial')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:5084400578f7df7f"]=function(event){
var result=(function(event){
  loadMoreDecryptComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:50a0b7ea29e2850c"]=function(event){
var result=(function(event){
  closeUpdateLinkedPicker(null)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:50d3750951171276"]=function(event){
var result=(function(event){
  postDecryptComment()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:5171d38dfa7dd123"]=function(event){
var result=(function(event){
  "document.getElementById('bcImportUrl').value='';document.getElementById('bcImportUrl').focus()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:52b5337129729dda"]=function(event){
var result=(function(event){
  "BulletinCreator.preview()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:56fb118a18a68e17"]=function(event){
var result=(function(event){
  _imgNav(1,event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:572f4f2a654f06a7"]=function(event){
var result=(function(event){
  event.stopPropagation()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:580cd80aade62ad0"]=function(event){
var result=(function(event){
  toggleStatsVisitors(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:59894e06eb7d1390"]=function(event){
var result=(function(event){
  closeDecryptModal()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:5a9699ccf05235e7"]=function(event){
var result=(function(event){
  closeSettings(null)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:5aa4db53d1ca013e"]=function(event){
var result=(function(event){
  _dcmSetFilter('updates')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:5afe4fc8c5b473be"]=function(event){
var result=(function(event){
  _settingsToggleMotion()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:600c90c84a7e7f6c"]=function(event){
var result=(function(event){
  _modalEditTab(this,'notes')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:63657a3d0cd4262d"]=function(event){
var result=(function(event){
  _mcdTab('desc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:646d7522b1b70256"]=function(event){
var result=(function(event){
  postCardComment()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:658da1335c3967e0"]=function(event){
var result=(function(event){
  changePage(1)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:66d84b8e05bddb9c"]=function(event){
var result=(function(event){
  fmtWrap('*')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:66e309f161cc61ab"]=function(event){
var result=(function(event){
  closeStats(null)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:6bcadc30ecdc4df4"]=function(event){
var result=(function(event){
  _ncmFormatText('highlight', 'ncmUpdateFullDesc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:6f0246e50b5b53f9"]=function(event){
var result=(function(event){
  "_discordLogout()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:6ffd096689be5267"]=function(event){
var result=(function(event){
  toggleCardComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7479da8bc84a50eb"]=function(event){
var result=(function(event){
  openGroupDrawer('sea1')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7480351ebc712a6b"]=function(event){
var result=(function(event){
  if(confirm('Supprimer le profil statistique Discord, les visites associées et l’inscription aux annonces MP ? Les compteurs agrégés et les commentaires publics ne seront pas supprimés.')) window.BloxProfile?.deleteMyProfileData().catch(e=>{const s=document.getElementById('profileDataStatus');if(s)s.textContent=e.message})
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:74a17a20921fc57e"]=function(event){
var result=(function(event){
  _modalEditSave()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7a08003dcee53586"]=function(event){
var result=(function(event){
  showStatsSection('presence',this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7b7023445aa57686"]=function(event){
var result=(function(event){
  _settingsOpenEditMode()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7dad24ddb6ca50fa"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','**')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7db2b1d2cbb53801"]=function(event){
var result=(function(event){
  closeSettings(null);setTimeout(openStats,250)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7dc83cfa543d8a42"]=function(event){
var result=(function(event){
  _settingsResetLocal(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7df177fd63336748"]=function(event){
var result=(function(event){
  _ncmFormatText('italic', 'ncmUpdateFullDesc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:7fc81fd1485fb443"]=function(event){
var result=(function(event){
  return slideTo('./neo_bulletin.html',event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:800b7f07731749db"]=function(event){
var result=(function(event){
  closeEditImgPopup()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:808394380efded8d"]=function(event){
var result=(function(event){
  document.getElementById('editImgFile').click()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:8763c79bc3832e36"]=function(event){
var result=(function(event){
  _ncmNextStep()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:87cedb6220af106d"]=function(event){
var result=(function(event){
  alert('Merci pour votre idée ! Elle sera examinée par les développeurs 🧪')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:895980578ae65f19"]=function(event){
var result=(function(event){
  nextResult()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:89cdbb1e643fcf7d"]=function(event){
var result=(function(event){
  saveUpdateLinkedCards()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:8f439d978451108e"]=function(event){
var result=(function(event){
  submitPoll()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:914e986d2a548ff5"]=function(event){
var result=(function(event){
  executeSearch()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:918aa3454e575c1e"]=function(event){
var result=(function(event){
  closeSettings(null);setTimeout(function(){window.BulletinCreator&&window.BulletinCreator.open()},200)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9447a2e6f20d97fb"]=function(event){
var result=(function(event){
  closeEditInline()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:95323ac28bb1e1e8"]=function(event){
var result=(function(event){
  toggleDecryptComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:955d454379f40c40"]=function(event){
var result=(function(event){
  _discordLogout()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9657f70398ef7148"]=function(event){
var result=(function(event){
  _ncmFormatText('underline', 'ncmUpdateFullDesc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:96f2bde909f36097"]=function(event){
var result=(function(event){
  _dcmSetFilter('actus')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:97f73acc573bcc67"]=function(event){
var result=(function(event){
  changePage(-1)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9a65987de40f3cac"]=function(event){
var result=(function(event){
  "BulletinCreator.addArticle()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9dcad247068b34fb"]=function(event){
var result=(function(event){
  "if(event.target===this)closeSearch()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9e462a63e71acf14"]=function(event){
var result=(function(event){
  _dcmSetFilter('gui')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9e505f38ada2d471"]=function(event){
var result=(function(event){
  event.preventDefault();window.location.href='./index.html'
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:9f7e390803e805db"]=function(event){
var result=(function(event){
  _modalEditTab(this,'theory')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a07336bee72d7401"]=function(event){
var result=(function(event){
  setSort('new')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a096bc00c735b20b"]=function(event){
var result=(function(event){
  _settingsStatsRefresh(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a118d30d47006253"]=function(event){
var result=(function(event){
  "BulletinCreator.pasteImportUrl()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a2095f136da702bd"]=function(event){
var result=(function(event){
  handleEditCmd({key:'Enter'})
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a25ac962fea003b7"]=function(event){
var result=(function(event){
  window.BloxProfile?.toggleReactionAnimations()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a2b69a4f126c838d"]=function(event){
var result=(function(event){
  "closeSearch()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a4b24a54a1551b6a"]=function(event){
var result=(function(event){
  confirmDelete()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a5dda4feb6900fcb"]=function(event){
var result=(function(event){
  _modalEditToggle()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a670d3f3687a499d"]=function(event){
var result=(function(event){
  _ncmFormatText('strike', 'ncmUpdateFullDesc')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:a7f95d363303afbe"]=function(event){
var result=(function(event){
  openGroupDrawer('sea2')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ad335932a531d54b"]=function(event){
var result=(function(event){
  fmtWrap('**')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b289cc5e077a3db1"]=function(event){
var result=(function(event){
  window.BloxSitePreferences?.toggleCreatorMode()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b52ada42df156a5a"]=function(event){
var result=(function(event){
  closeAllComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b6ed4fbe32e89e01"]=function(event){
var result=(function(event){
  prevResult()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b7f43a4460607541"]=function(event){
var result=(function(event){
  "toggleDarkMode()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b8db97c425be8fb5"]=function(event){
var result=(function(event){
  closeDeleteModal()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:b991c4c53e60c6c6"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','color')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ba625cdc08cf0c71"]=function(event){
var result=(function(event){
  return slideTo('./index.html',event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ba6fb25cc115c5fb"]=function(event){
var result=(function(event){
  _ncmFormatText('strike')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bad25fcdbf86e222"]=function(event){
var result=(function(event){
  showStatsSection('discord',this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bb1031aec5fd7033"]=function(event){
var result=(function(event){
  if(event.target===this)closeDecryptModal()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bc-format"]=function(event){
var result=(function(event){
  _bcMd(this.getAttribute('data-blox-target-id'),this.getAttribute('data-blox-format'));
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bc-remove-article"]=function(event){
var result=(function(event){
  BulletinCreator.removeArticle(Number(this.getAttribute('data-blox-article-index')));
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bd3ae162612b3941"]=function(event){
var result=(function(event){
  _dcmSetFilter('msg')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:bf271a86bc777656"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','~~')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:c4c8b82002d77651"]=function(event){
var result=(function(event){
  _ncmFormatText('highlight')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:c5865cf382b934d8"]=function(event){
var result=(function(event){
  fmtWrap('__')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:c72ffb7c8e4834d2"]=function(event){
var result=(function(event){
  openGroupDrawer('magnet')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:c989576603e98e55"]=function(event){
var result=(function(event){
  setFilter(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ca0c54f831d7f4ff"]=function(event){
var result=(function(event){
  _mcdTab('notes')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:cad40c58dec45324"]=function(event){
var result=(function(event){
  _settingsToggleSort()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:cdf063c3a4dd7755"]=function(event){
var result=(function(event){
  window.BloxProfile?.resetPreferences()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ce506ab719658250"]=function(event){
var result=(function(event){
  _ncmFormatText('bold')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ceb387c7d02fc241"]=function(event){
var result=(function(event){
  document.getElementById('ncmFileInput').click()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:cf1787b141ad020f"]=function(event){
var result=(function(event){
  setSort('top')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:cfad33c8da05506f"]=function(event){
var result=(function(event){
  _dcmSetFilter('fruit')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:cff23aa001f7f226"]=function(event){
var result=(function(event){
  _dcmSetFilter('vfx')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d165130ddbd130ba"]=function(event){
var result=(function(event){
  closeUpdateModal(null)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d1d6c8d6bbab3552"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','__')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d40eebe6d6f067a3"]=function(event){
var result=(function(event){
  _dcmSetFilter('groupe')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d47c9122e4dfcf63"]=function(event){
var result=(function(event){
  showStatsSection('publications',this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d4c274f795ae12ab"]=function(event){
var result=(function(event){
  closeSettings(null);setTimeout(()=>_cmdDelete(),250)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d56d93a1eb968cf1"]=function(event){
var result=(function(event){
  loadMoreCardComments()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d71754f281de92aa"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','*')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d79230497e4789e1"]=function(event){
var result=(function(event){
  _settingsToggleTheme()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d7c3f78f2dacbfa1"]=function(event){
var result=(function(event){
  "_bcMd('${targetId}','hl')"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d7f8508c0d16647a"]=function(event){
var result=(function(event){
  "BulletinCreator.publish()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:d9aff3097b692bc8"]=function(event){
var result=(function(event){
  saveEditImg()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:dda41dafbac3761e"]=function(event){
var result=(function(event){
  _discordLogin()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:dee1c047185e0a58"]=function(event){
var result=(function(event){
  _ncmPrevStep()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:e081fe12fe27f4b7"]=function(event){
var result=(function(event){
  openSearch()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:e17269219ba0fcd5"]=function(event){
var result=(function(event){
  openUpdateLinkedPicker(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:e3b4fcece963e5a9"]=function(event){
var result=(function(event){
  closeUpdateModal(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:e7885c8deb859809"]=function(event){
var result=(function(event){
  _settingsResetEdits(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:eb0fd7dbea67d777"]=function(event){
var result=(function(event){
  openDecryptModal('static-e-quake','Message de E. - Quake','')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ec37f47931e9c03e"]=function(event){
var result=(function(event){
  openSettings()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ee04264af6ab554e"]=function(event){
var result=(function(event){
  resetFilters()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:f22f0e8502b1a9c0"]=function(event){
var result=(function(event){
  closeGroupDrawer(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:f45e10cac669ac92"]=function(event){
var result=(function(event){
  window.BloxDiscordStats?.toggleAnnouncementDmConsent()
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:f927424de7dce12d"]=function(event){
var result=(function(event){
  "BulletinCreator.close()"
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:fcd9248ece7217fe"]=function(event){
var result=(function(event){
  openGroupDrawer('gameplay')
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:fce49f5c4c1e76bb"]=function(event){
var result=(function(event){
  toggleHlPicker(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["click:ff23dae17e07e039"]=function(event){
var result=(function(event){
  document.getElementById('ncmMsgFileInput').click()
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:136118ee63c54d8e"]=function(event){
var result=(function(event){
  document.getElementById('ncmMsgText').textContent=this.value||''
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:210e6ae3fcf2584a"]=function(event){
var result=(function(event){
  document.getElementById('ncmUpdateShortDescPreview').textContent=this.value||''
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:25c5133ddec23ccd"]=function(event){
var result=(function(event){
  document.getElementById('ncmUpdateTitlePreview').textContent=this.value||'Blox Fruits Update 28'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:26f2246e323fe6ee"]=function(event){
var result=(function(event){
  document.getElementById('ncmMsgInitials').textContent=this.value||'E.'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:275ccf4aaa4e8fa0"]=function(event){
var result=(function(event){
  autoResize(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:284350a39662305d"]=function(event){
var result=(function(event){
  document.getElementById('ncmEditTitle').textContent=this.value||'Titre de la carte'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:371d9aac83a17b9f"]=function(event){
var result=(function(event){
  document.getElementById('ncmUpdateVersionPreview').textContent=this.value||'Update 28'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:48225ea8528acb69"]=function(event){
var result=(function(event){
  _ncmMsgSrcChange(this.value)
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:507325b073f55324"]=function(event){
var result=(function(event){
  document.getElementById('ncmActusTitle').textContent=this.value||'TITRE DU DOSSIER'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:6573f833303d6698"]=function(event){
var result=(function(event){
  autoResize(this);updateCharCounter(this)
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:760e0bfc962ad2ba"]=function(event){
var result=(function(event){
  _ncmActusSyncPreview()
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:d19d9524798222c6"]=function(event){
var result=(function(event){
  document.getElementById('ncmMsgTitle').textContent=this.value||'Message de E.'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:d498315bda5c3348"]=function(event){
var result=(function(event){
  document.getElementById('ncmUpdateDatePreview').textContent=this.value||'Juillet 2026'
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:e5c1fa22fbca820d"]=function(event){
var result=(function(event){
  _dcmFilter()
}).call(this,event);if(result===false)event.preventDefault();};
actions["input:ff402f7e296665b4"]=function(event){
var result=(function(event){
  document.getElementById('ncmEditBadge').textContent=this.value||'EXCLU'
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:0b1ecab575f4be98"]=function(event){
var result=(function(event){
  if(event.key==='Enter'||event.key===' '){event.preventDefault();openSearch()}
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:1c9c3275ade6ac52"]=function(event){
var result=(function(event){
  "if(event.key==='Escape')closeSearch();if(event.key==='Enter'){event.preventDefault();executeSearch()}"
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:464abbe7cbbe0a44"]=function(event){
var result=(function(event){
  if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleCategory(this)}
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:76cf82e83dd3a058"]=function(event){
var result=(function(event){
  if(event.key==='Escape')closeSearch();if(event.key==='Enter'){event.preventDefault();executeSearch()}
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:9448c998d0953708"]=function(event){
var result=(function(event){
  handleEditCmd(event)
}).call(this,event);if(result===false)event.preventDefault();};
actions["keydown:d22602ff5119c990"]=function(event){
var result=(function(event){
  if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleDarkMode()}
}).call(this,event);if(result===false)event.preventDefault();};
actions["mousedown:8b19f0bb11dd6b09"]=function(event){
var result=(function(event){
  _saveFmtSel(event)
}).call(this,event);if(result===false)event.preventDefault();};
var bound=new WeakMap();
var selector='[data-blox-click-handler],[data-blox-keydown-handler],[data-blox-change-handler],[data-blox-input-handler],[data-blox-mousedown-handler]';
function bind(root){if(!root||(root.nodeType!==1&&root!==document))return;var nodes=root===document?[]:(root.matches&&root.matches(selector)?[root]:[]);if(root.querySelectorAll)nodes=nodes.concat(Array.prototype.slice.call(root.querySelectorAll(selector)));nodes.forEach(function(el){['click','keydown','change','input','mousedown'].forEach(function(ev){var key=el.getAttribute('data-blox-'+ev+'-handler'),fn=key&&actions[ev+':'+key];if(!fn)return;var seen=bound.get(el);if(!seen){seen=Object.create(null);bound.set(el,seen);}if(seen[ev])return;seen[ev]=true;el.addEventListener(ev,fn);});});}
bind(document);if(window.MutationObserver&&document.documentElement)new MutationObserver(function(records){records.forEach(function(r){r.addedNodes.forEach(bind);});}).observe(document.documentElement,{childList:true,subtree:true});
})();
