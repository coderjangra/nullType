if(NOT TARGET hermes-engine::libhermes)
add_library(hermes-engine::libhermes SHARED IMPORTED)
set_target_properties(hermes-engine::libhermes PROPERTIES
    IMPORTED_LOCATION "C:/Users/chira/.gradle/caches/8.8/transforms/2cfa0e7568cc1ff6fff6e39c56ea7b49/transformed/hermes-android-0.75.2-debug/prefab/modules/libhermes/libs/android.armeabi-v7a/libhermes.so"
    INTERFACE_INCLUDE_DIRECTORIES "C:/Users/chira/.gradle/caches/8.8/transforms/2cfa0e7568cc1ff6fff6e39c56ea7b49/transformed/hermes-android-0.75.2-debug/prefab/modules/libhermes/include"
    INTERFACE_LINK_LIBRARIES ""
)
endif()

