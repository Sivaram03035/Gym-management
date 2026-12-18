/**
 * Google Drive backups. Backups are copies of the whole spreadsheet, so every
 * sheet, formula and record is captured together.
 */

const NWG_BACKUP_FOLDER = "New Warriors Gym Backups";
const NWG_BACKUP_PREFIX = "NWG Backup — ";

function createBackupCopy_(reason) {
  var ss = getDb_();
  var file;
  try {
    file = DriveApp.getFileById(ss.getId());
  } catch (err) {
    throw nwgError_(
      "BACKUP_FAILED",
      "The spreadsheet file could not be opened in Google Drive. Check Drive permissions for the deploying account."
    );
  }
  var settings = readSettings_().values;
  var tz = getEffectiveTimezone_(settings);
  var stamp = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH-mm-ss");
  var label = (reason || "manual").replace(/[^a-z0-9-]/gi, "-").toLowerCase();
  var name = NWG_BACKUP_PREFIX + stamp + " (" + label + ")";

  var folder;
  var folders = DriveApp.getFoldersByName(NWG_BACKUP_FOLDER);
  if (folders.hasNext()) folder = folders.next();
  else folder = DriveApp.createFolder(NWG_BACKUP_FOLDER);

  var copy = file.makeCopy(name, folder);
  var payload = {
    fileId: copy.getId(),
    name: name,
    url: copy.getUrl(),
    createdAt: new Date().toISOString(),
    reason: reason || "manual",
  };

  updateSettingValue_("last_backup_at", payload.createdAt, "system");
  updateSettingValue_("last_backup_file", name, "system");
  updateSettingValue_("last_backup_url", payload.url, "system");

  try {
    pruneOldBackups_(folder, settingInt_(settings, "backup_retention_days", 14));
  } catch (err) {
    // Retention failure does not invalidate the backup that was just created.
  }

  return payload;
}

function pruneOldBackups_(folder, retentionDays) {
  var cutoff = Date.now() - Math.max(1, retentionDays) * 86400000;
  var files = folder.getFiles();
  var toDelete = [];
  while (files.hasNext()) {
    var f = files.next();
    var name = f.getName();
    if (name.indexOf(NWG_BACKUP_PREFIX) !== 0) continue;
    if (f.getDateCreated().getTime() < cutoff) toDelete.push(f);
  }
  for (var i = 0; i < toDelete.length; i++) {
    toDelete[i].setTrashed(true);
  }
}

function getBackupStatusInternal_() {
  var settings = readSettings_().values;
  return {
    enabled: settingBool_(settings, "backup_enabled", true),
    retentionDays: settingInt_(settings, "backup_retention_days", 14),
    lastBackupAt: settingValue_(settings, "last_backup_at", ""),
    lastBackupFile: settingValue_(settings, "last_backup_file", ""),
    lastBackupUrl: settingValue_(settings, "last_backup_url", ""),
    folderName: NWG_BACKUP_FOLDER,
  };
}
