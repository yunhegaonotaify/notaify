mod vault;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_store::Builder::default().build())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      vault::list_directory,
      vault::read_file,
      vault::write_file,
      vault::create_file,
      vault::create_directory,
      vault::rename,
      vault::move_entry,
      vault::delete_entry,
    ])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
